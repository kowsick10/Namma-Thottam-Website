package com.nammathottam.service;

import com.nammathottam.dto.CommonDtos.PageResponse;
import com.nammathottam.dto.StoreDtos.*;
import com.nammathottam.entity.*;
import com.nammathottam.exception.BadRequestException;
import com.nammathottam.exception.ResourceNotFoundException;
import com.nammathottam.repository.ProductRepository;
import com.nammathottam.repository.PurchaseOrderRepository;
import com.nammathottam.repository.SupplierRepository;
import com.nammathottam.repository.UserRepository;
import com.nammathottam.util.MoneyUtil;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Suppliers and purchase orders for stock replenishment. Receiving a purchase order creates stock batches. */
@Service
public class PurchasingService {

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final DateTimeFormatter PO_DATE = DateTimeFormatter.ofPattern("yyMMdd");

    private final SupplierRepository supplierRepository;
    private final PurchaseOrderRepository poRepository;
    private final ProductRepository productRepository;
    private final UserRepository userRepository;
    private final StockService stockService;
    private final Clock clock;

    public PurchasingService(SupplierRepository supplierRepository, PurchaseOrderRepository poRepository,
                             ProductRepository productRepository, UserRepository userRepository,
                             StockService stockService, Clock clock) {
        this.supplierRepository = supplierRepository;
        this.poRepository = poRepository;
        this.productRepository = productRepository;
        this.userRepository = userRepository;
        this.stockService = stockService;
        this.clock = clock;
    }

    // ---------------------------------------------------------------- suppliers

    @Transactional(readOnly = true)
    public List<SupplierResponse> suppliers() {
        return supplierRepository.findAllByOrderByActiveDescNameAsc().stream().map(PurchasingService::toSupplier).toList();
    }

    @Transactional
    public SupplierResponse createSupplier(SupplierRequest req) {
        Supplier s = new Supplier();
        apply(s, req);
        return toSupplier(supplierRepository.save(s));
    }

    @Transactional
    public SupplierResponse updateSupplier(Long id, SupplierRequest req) {
        Supplier s = supplierRepository.findById(id).orElseThrow(() -> ResourceNotFoundException.of("Supplier", id));
        apply(s, req);
        return toSupplier(s);
    }

    private static void apply(Supplier s, SupplierRequest req) {
        s.setName(req.name().trim());
        s.setContactName(blankToNull(req.contactName()));
        s.setPhone(blankToNull(req.phone()));
        s.setEmail(blankToNull(req.email()));
        s.setGstin(blankToNull(req.gstin()));
        s.setAddress(blankToNull(req.address()));
        s.setActive(req.active());
    }

    // ---------------------------------------------------------------- purchase orders

    @Transactional(readOnly = true)
    public PageResponse<PurchaseOrderResponse> list(Store store, int page, int size) {
        var result = poRepository.findByStoreIdOrderByCreatedAtDesc(store.getId(),
                PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 50)));
        return PageResponse.of(result, PurchasingService::toPo);
    }

    @Transactional(readOnly = true)
    public PurchaseOrderResponse get(Store store, Long id) {
        return toPo(require(store, id));
    }

    @Transactional
    public PurchaseOrderResponse create(Store store, Long userId, PurchaseOrderRequest req) {
        Supplier supplier = supplierRepository.findById(req.supplierId())
                .orElseThrow(() -> ResourceNotFoundException.of("Supplier", req.supplierId()));
        if (!supplier.isActive()) {
            throw new BadRequestException(supplier.getName() + " is marked inactive");
        }
        Set<Long> seen = new HashSet<>();
        for (PurchaseOrderItemRequest line : req.items()) {
            if (!seen.add(line.productId())) {
                throw new BadRequestException("Each product can appear only once in a purchase order");
            }
        }
        Map<Long, Product> products = productRepository.findAllById(seen).stream()
                .collect(Collectors.toMap(Product::getId, Function.identity()));

        PurchaseOrder po = new PurchaseOrder();
        po.setPoNumber(newPoNumber());
        po.setStore(store);
        po.setSupplier(supplier);
        po.setStatus(PurchaseOrderStatus.DRAFT);
        po.setExpectedDate(req.expectedDate());
        po.setNotes(blankToNull(req.notes()));
        po.setCreatedBy(userRepository.getReferenceById(userId));
        BigDecimal total = BigDecimal.ZERO;
        for (PurchaseOrderItemRequest line : req.items()) {
            Product product = products.get(line.productId());
            if (product == null) {
                throw ResourceNotFoundException.of("Product", line.productId());
            }
            PurchaseOrderItem item = new PurchaseOrderItem();
            item.setProduct(product);
            item.setQuantity(line.quantity());
            item.setUnitCost(MoneyUtil.scale(line.unitCost()));
            po.addItem(item);
            total = total.add(line.unitCost().multiply(BigDecimal.valueOf(line.quantity())));
        }
        po.setTotalCost(MoneyUtil.scale(total));
        return toPo(poRepository.save(po));
    }

    @Transactional
    public PurchaseOrderResponse markOrdered(Store store, Long id) {
        PurchaseOrder po = require(store, id);
        if (po.getStatus() != PurchaseOrderStatus.DRAFT) {
            throw new BadRequestException("Only draft purchase orders can be sent to the supplier");
        }
        po.setStatus(PurchaseOrderStatus.ORDERED);
        po.setOrderedAt(LocalDateTime.now(clock));
        return toPo(po);
    }

    @Transactional
    public PurchaseOrderResponse cancel(Store store, Long id) {
        PurchaseOrder po = require(store, id);
        if (po.getStatus() == PurchaseOrderStatus.RECEIVED || po.getStatus() == PurchaseOrderStatus.CANCELLED) {
            throw new BadRequestException("This purchase order is already " + po.getStatus().name().toLowerCase(Locale.ROOT));
        }
        po.setStatus(PurchaseOrderStatus.CANCELLED);
        return toPo(po);
    }

    /** Records the goods that arrived: each line with a quantity becomes a stock batch (with expiry if given). */
    @Transactional
    public PurchaseOrderResponse receive(Store store, Long userId, Long id, ReceivePurchaseOrderRequest req) {
        PurchaseOrder po = require(store, id);
        if (po.getStatus() != PurchaseOrderStatus.ORDERED && po.getStatus() != PurchaseOrderStatus.DRAFT) {
            throw new BadRequestException("This purchase order cannot be received any more");
        }
        Map<Long, PurchaseOrderItem> items = po.getItems().stream()
                .collect(Collectors.toMap(PurchaseOrderItem::getId, Function.identity()));
        int receivedUnits = 0;
        BigDecimal receivedCost = BigDecimal.ZERO;
        for (ReceiveLine line : req.lines()) {
            PurchaseOrderItem item = items.get(line.itemId());
            if (item == null) {
                throw new BadRequestException("Line " + line.itemId() + " is not part of " + po.getPoNumber());
            }
            if (line.receivedQuantity() > item.getQuantity()) {
                throw new BadRequestException("Received more " + item.getProduct().getName()
                        + " than ordered. Create a new purchase order for the extra units.");
            }
            item.setReceivedQuantity(line.receivedQuantity());
            if (line.receivedQuantity() > 0) {
                stockService.receive(userId, item.getProduct().getId(), line.receivedQuantity(), line.batchCode(),
                        line.expiryDate(), item.getUnitCost(), po, "Received against " + po.getPoNumber());
                receivedUnits += line.receivedQuantity();
                receivedCost = receivedCost.add(item.getUnitCost().multiply(BigDecimal.valueOf(line.receivedQuantity())));
            }
        }
        if (receivedUnits == 0) {
            throw new BadRequestException("Enter the quantity received for at least one product");
        }
        po.setStatus(PurchaseOrderStatus.RECEIVED);
        po.setReceivedAt(LocalDateTime.now(clock));
        po.setTotalCost(MoneyUtil.scale(receivedCost));
        return toPo(po);
    }

    private PurchaseOrder require(Store store, Long id) {
        return poRepository.findByIdAndStoreId(id, store.getId())
                .orElseThrow(() -> ResourceNotFoundException.of("Purchase order", id));
    }

    private String newPoNumber() {
        String prefix = "PO" + LocalDate.now(clock).format(PO_DATE);
        String candidate;
        do {
            candidate = prefix + String.format("%04d", RANDOM.nextInt(10_000));
        } while (poRepository.existsByPoNumber(candidate));
        return candidate;
    }

    static SupplierResponse toSupplier(Supplier s) {
        return new SupplierResponse(s.getId(), s.getName(), s.getContactName(), s.getPhone(), s.getEmail(),
                s.getGstin(), s.getAddress(), s.isActive());
    }

    static PurchaseOrderResponse toPo(PurchaseOrder po) {
        List<PurchaseOrderItemResponse> items = po.getItems().stream()
                .map(i -> new PurchaseOrderItemResponse(i.getId(), i.getProduct().getId(), i.getProduct().getName(),
                        i.getQuantity(), i.getUnitCost(), i.getReceivedQuantity(),
                        MoneyUtil.scale(i.getUnitCost().multiply(BigDecimal.valueOf(i.getQuantity())))))
                .toList();
        return new PurchaseOrderResponse(po.getId(), po.getPoNumber(), po.getStatus(), po.getSupplier().getId(),
                po.getSupplier().getName(), po.getExpectedDate(), po.getNotes(), po.getTotalCost(),
                po.getCreatedBy() == null ? null : po.getCreatedBy().getFullName(), po.getCreatedAt(),
                po.getOrderedAt(), po.getReceivedAt(), items);
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
