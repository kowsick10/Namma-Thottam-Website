package com.nammathottam.service;

import com.nammathottam.dto.CommonDtos.PageResponse;
import com.nammathottam.dto.StoreDtos.*;
import com.nammathottam.entity.*;
import com.nammathottam.exception.BadRequestException;
import com.nammathottam.exception.ResourceNotFoundException;
import com.nammathottam.repository.*;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Store stock operations with batch / expiry tracking.
 * <ul>
 *   <li><b>Sellable</b> stock is {@link Inventory#getQuantity()}: it drops when a customer places an order
 *       (reservation) and is what the website shows.</li>
 *   <li><b>Physical</b> stock is held in {@link InventoryBatch batches}. Batches are drawn down
 *       First-Expired-First-Out when the order is packed; expired batches are never picked.</li>
 *   <li>Stock that was loaded before batch tracking existed has no batch ("untracked") and is still sellable.</li>
 * </ul>
 * Every change writes a {@link StockMovement} so the store has a full audit trail.
 */
@Service
public class StockService {

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final DateTimeFormatter BATCH_DATE = DateTimeFormatter.ofPattern("yyMMdd");

    private final InventoryRepository inventoryRepository;
    private final InventoryBatchRepository batchRepository;
    private final OrderItemBatchRepository orderItemBatchRepository;
    private final StockMovementRepository movementRepository;
    private final ProductRepository productRepository;
    private final UserRepository userRepository;
    private final Clock clock;

    public StockService(InventoryRepository inventoryRepository, InventoryBatchRepository batchRepository,
                        OrderItemBatchRepository orderItemBatchRepository, StockMovementRepository movementRepository,
                        ProductRepository productRepository, UserRepository userRepository, Clock clock) {
        this.inventoryRepository = inventoryRepository;
        this.batchRepository = batchRepository;
        this.orderItemBatchRepository = orderItemBatchRepository;
        this.movementRepository = movementRepository;
        this.productRepository = productRepository;
        this.userRepository = userRepository;
        this.clock = clock;
    }

    // ---------------------------------------------------------------- queries

    @Transactional(readOnly = true)
    public PageResponse<StockItemResponse> list(String q, boolean lowOnly, int page, int size) {
        var result = inventoryRepository.search(q == null ? "" : q.trim(), lowOnly,
                PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100)));
        List<Long> ids = result.getContent().stream().map(i -> i.getProduct().getId()).toList();
        Map<Long, List<InventoryBatch>> batches = ids.isEmpty() ? Map.of()
                : batchRepository.findFefo(ids).stream().collect(Collectors.groupingBy(b -> b.getProduct().getId()));
        return PageResponse.of(result, i -> toStockItem(i, batches.getOrDefault(i.getProduct().getId(), List.of())));
    }

    @Transactional(readOnly = true)
    public ScanResponse scan(String barcode) {
        Product product = productRepository.findByBarcode(barcode == null ? "" : barcode.trim())
                .orElseThrow(() -> new ResourceNotFoundException("No product has barcode " + barcode));
        Inventory inventory = requireInventory(product.getId());
        List<BatchResponse> batches = batchRepository.findForProduct(product.getId()).stream()
                .filter(b -> b.getQuantityRemaining() > 0).map(this::toBatch).toList();
        long batched = batches.stream().mapToLong(BatchResponse::quantityRemaining).sum();
        return new ScanResponse(product.getId(), product.getName(), product.getBarcode(), inventory.getQuantity(),
                batched, batches);
    }

    @Transactional(readOnly = true)
    public List<BatchResponse> batches(Long productId) {
        return batchRepository.findForProduct(productId).stream().map(this::toBatch).toList();
    }

    @Transactional(readOnly = true)
    public List<BatchResponse> expiring(int days) {
        LocalDate until = today().plusDays(Math.max(0, Math.min(days, 90)));
        return batchRepository.findExpiringBy(until).stream().map(this::toBatch).toList();
    }

    @Transactional(readOnly = true)
    public long countExpiring(int days) {
        return batchRepository.countExpiringBy(today().plusDays(days));
    }

    @Transactional(readOnly = true)
    public PageResponse<MovementResponse> movements(Long productId, StockMovementType type, int page, int size) {
        var result = movementRepository.search(productId, type,
                PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100)));
        return PageResponse.of(result, m -> new MovementResponse(m.getId(), m.getProduct().getId(),
                m.getProduct().getName(), m.getBatch() == null ? null : m.getBatch().getBatchCode(), m.getType(),
                m.getQuantity(), m.getReason(), m.getReference(),
                m.getUser() == null ? "System" : m.getUser().getFullName(), m.getCreatedAt()));
    }

    /** Low-stock products with a suggested order quantity (enough to reach three times the alert level). */
    @Transactional(readOnly = true)
    public List<ReplenishmentSuggestion> replenishment() {
        var low = inventoryRepository.search("", true, PageRequest.of(0, 200)).getContent();
        return low.stream()
                .filter(i -> i.getProduct().isActive())
                .map(i -> {
                    int threshold = Math.max(i.getLowStockThreshold(), 1);
                    int suggested = Math.max(threshold * 3 - i.getQuantity(), threshold);
                    BigDecimal lastCost = batchRepository.findForProduct(i.getProduct().getId()).stream()
                            .filter(b -> b.getUnitCost() != null)
                            .max(Comparator.comparing(InventoryBatch::getReceivedAt))
                            .map(InventoryBatch::getUnitCost).orElse(null);
                    return new ReplenishmentSuggestion(i.getProduct().getId(), i.getProduct().getName(),
                            i.getProduct().getCategory().getName(), i.getQuantity(), i.getLowStockThreshold(),
                            suggested, lastCost);
                })
                .toList();
    }

    // ---------------------------------------------------------------- changes made by store staff

    @Transactional
    public BatchResponse receive(Long userId, ReceiveStockRequest req) {
        return toBatch(receive(userId, req.productId(), req.quantity(), req.batchCode(), req.expiryDate(),
                req.unitCost(), null, req.note() == null || req.note().isBlank() ? "Stock received" : req.note().trim()));
    }

    /** Adds a new batch and makes its units sellable. Also used when a purchase order is received. */
    @Transactional(propagation = Propagation.REQUIRED)
    public InventoryBatch receive(Long userId, Long productId, int quantity, String batchCode, LocalDate expiryDate,
                                  BigDecimal unitCost, PurchaseOrder po, String reason) {
        if (quantity <= 0) {
            throw new BadRequestException("Quantity must be at least 1");
        }
        if (expiryDate != null && expiryDate.isBefore(today())) {
            throw new BadRequestException("This batch has already expired (" + expiryDate + "). Do not receive it.");
        }
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> ResourceNotFoundException.of("Product", productId));
        Inventory inventory = inventoryRepository.lockByProductId(productId)
                .orElseThrow(() -> ResourceNotFoundException.of("Inventory for product", productId));

        InventoryBatch batch = new InventoryBatch();
        batch.setProduct(product);
        batch.setBatchCode(batchCode == null || batchCode.isBlank() ? newBatchCode() : batchCode.trim().toUpperCase(Locale.ROOT));
        batch.setQuantityReceived(quantity);
        batch.setQuantityRemaining(quantity);
        batch.setExpiryDate(expiryDate);
        batch.setUnitCost(unitCost);
        batch.setPurchaseOrder(po);
        batchRepository.save(batch);

        inventory.setQuantity(inventory.getQuantity() + quantity);
        record(product, batch, StockMovementType.RECEIVED, quantity, reason, po == null ? null : po.getPoNumber(), userId);
        return batch;
    }

    /**
     * DAMAGED / EXPIRED write-offs take units out (quantity is the positive number of units removed).
     * ADJUSTMENT is a signed stock-count correction.
     */
    @Transactional
    public StockItemResponse adjust(Long userId, AdjustStockRequest req) {
        StockMovementType type = req.type();
        if (type != StockMovementType.DAMAGED && type != StockMovementType.EXPIRED && type != StockMovementType.ADJUSTMENT) {
            throw new BadRequestException("Use DAMAGED, EXPIRED or ADJUSTMENT for manual stock changes");
        }
        int change = type == StockMovementType.ADJUSTMENT ? req.quantity() : -Math.abs(req.quantity());
        if (change == 0) {
            throw new BadRequestException("Quantity cannot be zero");
        }
        Inventory inventory = inventoryRepository.lockByProductId(req.productId())
                .orElseThrow(() -> ResourceNotFoundException.of("Inventory for product", req.productId()));
        Product product = inventory.getProduct();

        InventoryBatch batch = null;
        if (req.batchId() != null) {
            batch = batchRepository.lockById(req.batchId())
                    .filter(b -> b.getProduct().getId().equals(product.getId()))
                    .orElseThrow(() -> ResourceNotFoundException.of("Batch", req.batchId()));
        } else if (type == StockMovementType.EXPIRED) {
            throw new BadRequestException("Choose the expired batch to write off");
        }

        if (change < 0) {
            int units = -change;
            if (batch != null && units > batch.getQuantityRemaining()) {
                throw new BadRequestException("Batch " + batch.getBatchCode() + " has only "
                        + batch.getQuantityRemaining() + " units left");
            }
            if (units > inventory.getQuantity()) {
                throw new BadRequestException("Only " + inventory.getQuantity() + " units of " + product.getName()
                        + " are free; the rest are reserved for open orders. Pack or cancel those orders first.");
            }
        }
        if (batch != null) {
            batch.setQuantityRemaining(batch.getQuantityRemaining() + change);
        }
        inventory.setQuantity(inventory.getQuantity() + change);
        record(product, batch, type, change, req.reason().trim(), null, userId);
        List<InventoryBatch> batches = batchRepository.findFefo(List.of(product.getId()));
        return toStockItem(inventory, batches);
    }

    @Transactional
    public StockItemResponse setThreshold(Long productId, int threshold) {
        Inventory inventory = inventoryRepository.lockByProductId(productId)
                .orElseThrow(() -> ResourceNotFoundException.of("Inventory for product", productId));
        inventory.setLowStockThreshold(threshold);
        return toStockItem(inventory, batchRepository.findFefo(List.of(productId)));
    }

    // ---------------------------------------------------------------- order fulfilment

    /** Picker guidance: FEFO batches (unexpired first) for the given products, without locking. */
    @Transactional(readOnly = true)
    public Map<Long, List<InventoryBatch>> fefoBatches(List<Long> productIds) {
        if (productIds.isEmpty()) {
            return Map.of();
        }
        return batchRepository.findFefo(productIds).stream()
                .collect(Collectors.groupingBy(b -> b.getProduct().getId(), LinkedHashMap::new, Collectors.toList()));
    }

    /**
     * Draws the packed quantities from batches, earliest expiry first, skipping expired batches. Units
     * beyond what batches hold are treated as untracked stock (loaded before batch tracking). Runs once
     * per order: a second call is a no-op.
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public void consumeForOrder(Order order) {
        if (orderItemBatchRepository.existsByOrderItemOrderId(order.getId())) {
            return;
        }
        LocalDate today = today();
        for (OrderItem item : order.getItems()) {
            if (item.getProduct() == null) {
                continue;
            }
            int need = item.getQuantity();
            for (InventoryBatch batch : batchRepository.lockFefo(item.getProduct().getId())) {
                if (need == 0) {
                    break;
                }
                if (batch.isExpiredOn(today)) {
                    continue;
                }
                int take = Math.min(need, batch.getQuantityRemaining());
                batch.setQuantityRemaining(batch.getQuantityRemaining() - take);
                orderItemBatchRepository.save(new OrderItemBatch(item, batch, take));
                record(item.getProduct(), batch, StockMovementType.PICKED, -take, "Packed for order",
                        order.getOrderNumber(), null);
                need -= take;
            }
            if (need > 0) {
                record(item.getProduct(), null, StockMovementType.PICKED, -need, "Packed for order (untracked stock)",
                        order.getOrderNumber(), null);
            }
        }
    }

    /** Puts the units of a cancelled, already-packed order back into the batches they came from. */
    @Transactional(propagation = Propagation.MANDATORY)
    public void restoreForOrder(Order order) {
        List<OrderItemBatch> taken = orderItemBatchRepository.findByOrderId(order.getId());
        for (OrderItemBatch oib : taken) {
            InventoryBatch batch = batchRepository.lockById(oib.getBatch().getId()).orElse(null);
            if (batch == null) {
                continue;
            }
            batch.setQuantityRemaining(batch.getQuantityRemaining() + oib.getQuantity());
            record(batch.getProduct(), batch, StockMovementType.RETURNED, oib.getQuantity(),
                    "Returned to shelf: order cancelled", order.getOrderNumber(), null);
        }
        orderItemBatchRepository.deleteAll(taken);
    }

    // ---------------------------------------------------------------- helpers

    private void record(Product product, InventoryBatch batch, StockMovementType type, int quantity, String reason,
                        String reference, Long userId) {
        StockMovement m = new StockMovement();
        m.setProduct(product);
        m.setBatch(batch);
        m.setType(type);
        m.setQuantity(quantity);
        m.setReason(reason == null ? null : reason.length() > 255 ? reason.substring(0, 255) : reason);
        m.setReference(reference);
        m.setUser(userId == null ? null : userRepository.getReferenceById(userId));
        movementRepository.save(m);
    }

    private Inventory requireInventory(Long productId) {
        return inventoryRepository.findByProductId(productId)
                .orElseThrow(() -> ResourceNotFoundException.of("Inventory for product", productId));
    }

    private LocalDate today() {
        return LocalDate.now(clock);
    }

    private String newBatchCode() {
        return "B" + today().format(BATCH_DATE) + "-" + String.format("%04d", RANDOM.nextInt(10_000));
    }

    StockItemResponse toStockItem(Inventory i, List<InventoryBatch> batches) {
        long batched = batches.stream().mapToLong(InventoryBatch::getQuantityRemaining).sum();
        LocalDate nextExpiry = batches.stream().map(InventoryBatch::getExpiryDate).filter(Objects::nonNull)
                .min(Comparator.naturalOrder()).orElse(null);
        Product p = i.getProduct();
        return new StockItemResponse(p.getId(), p.getName(), p.getBarcode(), p.getCategory().getName(),
                i.getQuantity(), i.getLowStockThreshold(), i.isLowStock(), p.isActive(), batched,
                nextExpiry, batches.size(), i.getUpdatedAt());
    }

    BatchResponse toBatch(InventoryBatch b) {
        LocalDate today = today();
        Long days = b.getExpiryDate() == null ? null : ChronoUnit.DAYS.between(today, b.getExpiryDate());
        return new BatchResponse(b.getId(), b.getProduct().getId(), b.getProduct().getName(), b.getBatchCode(),
                b.getQuantityReceived(), b.getQuantityRemaining(), b.getExpiryDate(), days, b.isExpiredOn(today),
                b.getUnitCost(), b.getPurchaseOrder() == null ? null : b.getPurchaseOrder().getPoNumber(),
                b.getReceivedAt());
    }
}
