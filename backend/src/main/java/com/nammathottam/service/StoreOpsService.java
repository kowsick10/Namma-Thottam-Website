package com.nammathottam.service;

import com.nammathottam.dto.AdminDtos.TopProduct;
import com.nammathottam.dto.CommonDtos.PageResponse;
import com.nammathottam.dto.OrderDtos.ShippingAddress;
import com.nammathottam.dto.OrderDtos.StatusHistoryResponse;
import com.nammathottam.dto.StoreDtos.*;
import com.nammathottam.entity.*;
import com.nammathottam.exception.ApiException;
import com.nammathottam.exception.BadRequestException;
import com.nammathottam.exception.ResourceNotFoundException;
import com.nammathottam.repository.*;
import com.nammathottam.util.MoneyUtil;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.*;
import java.util.*;
import java.util.stream.Collectors;

/** Everything a dark store manager does: order queue, picking and packing, dispatch, partners, settings, reports. */
@Service
public class StoreOpsService {

    private static final List<OrderStatus> OPEN = List.of(OrderStatus.PLACED, OrderStatus.CONFIRMED,
            OrderStatus.PACKED, OrderStatus.OUT_FOR_DELIVERY);
    private static final List<AssignmentStatus> CURRENT_OR_DONE = List.of(AssignmentStatus.OFFERED,
            AssignmentStatus.ACCEPTED, AssignmentStatus.PICKED_UP, AssignmentStatus.DELIVERED);

    private final UserRepository userRepository;
    private final StoreRepository storeRepository;
    private final OrderRepository orderRepository;
    private final OrderService orderService;
    private final StockService stockService;
    private final FulfilmentService fulfilmentService;
    private final DeliveryPartnerRepository partnerRepository;
    private final DeliveryAssignmentRepository assignmentRepository;
    private final InventoryRepository inventoryRepository;
    private final DeliveryZoneRepository zoneRepository;
    private final SosAlertRepository sosRepository;
    private final StockMovementRepository movementRepository;
    private final Clock clock;

    public StoreOpsService(UserRepository userRepository, StoreRepository storeRepository,
                           OrderRepository orderRepository, OrderService orderService, StockService stockService,
                           FulfilmentService fulfilmentService, DeliveryPartnerRepository partnerRepository,
                           DeliveryAssignmentRepository assignmentRepository, InventoryRepository inventoryRepository,
                           DeliveryZoneRepository zoneRepository, SosAlertRepository sosRepository,
                           StockMovementRepository movementRepository, Clock clock) {
        this.userRepository = userRepository;
        this.storeRepository = storeRepository;
        this.orderRepository = orderRepository;
        this.orderService = orderService;
        this.stockService = stockService;
        this.fulfilmentService = fulfilmentService;
        this.partnerRepository = partnerRepository;
        this.assignmentRepository = assignmentRepository;
        this.inventoryRepository = inventoryRepository;
        this.zoneRepository = zoneRepository;
        this.sosRepository = sosRepository;
        this.movementRepository = movementRepository;
        this.clock = clock;
    }

    /** The store the logged-in manager runs. */
    @Transactional(readOnly = true)
    public Store requireStore(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Please login to continue"));
        if (user.getStore() == null) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Your account is not linked to a store yet. Ask the admin to assign one.");
        }
        Store store = user.getStore();
        store.getName(); // initialise the lazy proxy inside the transaction
        return store;
    }

    // ---------------------------------------------------------------- dashboard & queue

    @Transactional(readOnly = true)
    public StoreDashboardResponse dashboard(Long userId) {
        Store store = requireStore(userId);
        LocalDateTime start = today().atStartOfDay();
        List<Order> todays = orderRepository.findForStoreReport(store.getId(), start, start.plusDays(1));
        List<Order> queue = orderRepository.findStoreQueue(store.getId(), OPEN);
        long newOrders = queue.stream().filter(o -> o.getStatus() == OrderStatus.PLACED && !awaitingPayment(o)).count();
        long deliveredToday = assignmentRepository.deliveredForStore(store.getId(), start, start.plusDays(1)).size();
        BigDecimal salesToday = todays.stream()
                .filter(o -> o.getStatus() != OrderStatus.CANCELLED && o.getPaymentStatus() == PaymentStatus.PAID)
                .map(Order::getTotal).reduce(BigDecimal.ZERO, BigDecimal::add);
        return new StoreDashboardResponse(toStore(store), newOrders,
                count(queue, OrderStatus.CONFIRMED), count(queue, OrderStatus.PACKED),
                count(queue, OrderStatus.OUT_FOR_DELIVERY), deliveredToday,
                todays.stream().filter(o -> o.getStatus() == OrderStatus.CANCELLED).count(),
                MoneyUtil.scale(salesToday), inventoryRepository.countLowStock(), stockService.countExpiring(3),
                partnerRepository.countByStoreIdAndOnlineTrue(store.getId()), sosRepository.countOpen(store.getId()),
                queue.stream().map(this::toCard).toList());
    }

    @Transactional(readOnly = true)
    public List<StoreOrderCard> queue(Long userId) {
        Store store = requireStore(userId);
        return orderRepository.findStoreQueue(store.getId(), OPEN).stream().map(this::toCard).toList();
    }

    @Transactional(readOnly = true)
    public PageResponse<StoreOrderCard> search(Long userId, OrderStatus status, String q, LocalDate date, int page, int size) {
        Store store = requireStore(userId);
        var result = orderRepository.storeSearch(store.getId(), status, q == null ? "" : q.trim(), date,
                PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100)));
        return PageResponse.of(result, this::toCard);
    }

    @Transactional(readOnly = true)
    public StoreOrderDetail detail(Long userId, Long orderId) {
        Store store = requireStore(userId);
        return toDetail(requireOrder(store, orderId), store);
    }

    // ---------------------------------------------------------------- order actions

    @Transactional
    public StoreOrderDetail accept(Long userId, Long orderId) {
        Store store = requireStore(userId);
        Order order = requireOrder(store, orderId);
        if (order.getStatus() != OrderStatus.PLACED) {
            throw new BadRequestException("Only new orders can be accepted");
        }
        orderService.transition(order, OrderStatus.CONFIRMED, "Order accepted by the store - picking has started");
        return toDetail(order, store);
    }

    /**
     * Updates the picking checklist. With a barcode, one unit of the matching line is picked (scanner workflow);
     * with an item id, the quantity is added (negative to undo).
     */
    @Transactional
    public StoreOrderDetail pick(Long userId, Long orderId, PickRequest req) {
        Store store = requireStore(userId);
        Order order = requireOrder(store, orderId);
        if (order.getStatus() != OrderStatus.CONFIRMED) {
            throw new BadRequestException(order.getStatus() == OrderStatus.PLACED
                    ? "Accept the order before picking" : "Picking is finished for this order");
        }
        OrderItem item;
        int delta = req.quantity() == null ? 1 : req.quantity();
        if (req.barcode() != null && !req.barcode().isBlank()) {
            String code = req.barcode().trim();
            List<OrderItem> matches = order.getItems().stream()
                    .filter(i -> i.getProduct() != null && code.equals(i.getProduct().getBarcode()))
                    .toList();
            if (matches.isEmpty()) {
                throw new BadRequestException("Barcode " + code + " is not in this order. Check the product.");
            }
            item = matches.stream().filter(i -> i.getPickedQuantity() < i.getQuantity()).findFirst()
                    .orElseThrow(() -> new BadRequestException("All units of " + matches.get(0).getProductName()
                            + " are already picked"));
            delta = 1;
        } else if (req.itemId() != null) {
            item = order.getItems().stream().filter(i -> i.getId().equals(req.itemId())).findFirst()
                    .orElseThrow(() -> ResourceNotFoundException.of("Order item", req.itemId()));
        } else {
            throw new BadRequestException("Scan a barcode or choose an item");
        }
        item.setPickedQuantity(Math.max(0, Math.min(item.getQuantity(), item.getPickedQuantity() + delta)));
        return toDetail(order, store);
    }

    @Transactional
    public StoreOrderDetail pack(Long userId, Long orderId) {
        Store store = requireStore(userId);
        Order order = requireOrder(store, orderId);
        if (order.getStatus() != OrderStatus.CONFIRMED) {
            throw new BadRequestException("Only orders being picked can be packed");
        }
        List<String> missing = order.getItems().stream()
                .filter(i -> i.getPickedQuantity() < i.getQuantity())
                .map(i -> i.getProductName() + " (" + i.getPickedQuantity() + "/" + i.getQuantity() + ")")
                .toList();
        if (!missing.isEmpty()) {
            throw new BadRequestException("Pick every item before packing: " + String.join(", ", missing));
        }
        orderService.transition(order, OrderStatus.PACKED, "Packed and waiting for a delivery partner");
        return toDetail(order, store);
    }

    @Transactional
    public StoreOrderDetail cancel(Long userId, Long orderId, String reason) {
        Store store = requireStore(userId);
        Order order = requireOrder(store, orderId);
        if (order.getStatus() == OrderStatus.OUT_FOR_DELIVERY) {
            throw new BadRequestException("The order is already on its way. Contact the delivery partner or the admin.");
        }
        orderService.transition(order, OrderStatus.CANCELLED, "Cancelled by the store: " + reason.trim());
        return toDetail(order, store);
    }

    @Transactional
    public StoreOrderDetail assign(Long userId, Long orderId, Long partnerId) {
        Store store = requireStore(userId);
        Order order = requireOrder(store, orderId);
        DeliveryPartner partner = requirePartner(store, partnerId);
        fulfilmentService.assignTo(order, partner);
        return toDetail(order, store);
    }

    // ---------------------------------------------------------------- partners & staff

    @Transactional(readOnly = true)
    public List<StorePartnerResponse> partners(Long userId) {
        Store store = requireStore(userId);
        LocalDateTime start = today().atStartOfDay();
        return partnerRepository.findByStoreId(store.getId()).stream()
                .map(p -> new StorePartnerResponse(p.getId(), p.getUser().getFullName(), p.getUser().getPhone(),
                        p.getVehicleType(), p.getVehicleNumber(), p.getKycStatus(), p.isOnline(),
                        p.getUser().isEnabled(), fulfilmentService.activeCount(p.getId()),
                        assignmentRepository.deliveredBetween(p.getId(), start, start.plusDays(1)).size(),
                        MoneyUtil.scale(assignmentRepository.unsettledCashTotal(p.getId())),
                        round1(assignmentRepository.averageRating(p.getId())), p.getLastLocationAt()))
                .toList();
    }

    /** The partner hands collected cash-on-delivery money to the store; the manager confirms the amount. */
    @Transactional
    public CashSettlementResponse settleCash(Long userId, Long partnerId) {
        Store store = requireStore(userId);
        DeliveryPartner partner = requirePartner(store, partnerId);
        List<DeliveryAssignment> unsettled = assignmentRepository.unsettledCash(partnerId);
        if (unsettled.isEmpty()) {
            throw new BadRequestException(partner.getUser().getFullName() + " has no cash to settle");
        }
        BigDecimal total = BigDecimal.ZERO;
        for (DeliveryAssignment a : unsettled) {
            a.setCashSettled(true);
            total = total.add(a.getCashCollected());
        }
        return new CashSettlementResponse(partnerId, partner.getUser().getFullName(), unsettled.size(),
                MoneyUtil.scale(total));
    }

    @Transactional(readOnly = true)
    public List<StaffMember> staff(Long userId) {
        Store store = requireStore(userId);
        List<StaffMember> list = new ArrayList<>();
        userRepository.findByRoleAndStore(RoleName.ROLE_STORE_MANAGER, store.getId()).forEach(u ->
                list.add(new StaffMember(u.getId(), u.getFullName(), u.getEmail(), u.getPhone(), "Store manager",
                        u.isEnabled())));
        partnerRepository.findByStoreId(store.getId()).forEach(p ->
                list.add(new StaffMember(p.getUser().getId(), p.getUser().getFullName(), p.getUser().getEmail(),
                        p.getUser().getPhone(), "Delivery partner", p.getUser().isEnabled())));
        return list;
    }

    // ---------------------------------------------------------------- settings

    @Transactional(readOnly = true)
    public StoreResponse store(Long userId) {
        return toStore(requireStore(userId));
    }

    @Transactional
    public StoreResponse updateSettings(Long userId, StoreSettingsRequest req) {
        Store store = storeRepository.findById(requireStore(userId).getId()).orElseThrow();
        if (!req.closesAt().isAfter(req.opensAt())) {
            throw new BadRequestException("Closing time must be after opening time");
        }
        store.setAcceptingOrders(req.acceptingOrders());
        store.setOpensAt(req.opensAt());
        store.setClosesAt(req.closesAt());
        store.setPhone(req.phone() == null || req.phone().isBlank() ? null : req.phone());
        return toStore(store);
    }

    // ---------------------------------------------------------------- SOS

    @Transactional(readOnly = true)
    public List<SosResponse> sos(Long userId) {
        Store store = requireStore(userId);
        return sosRepository.findRecent(store.getId(), PageRequest.of(0, 50)).stream().map(StoreOpsService::toSos).toList();
    }

    @Transactional
    public SosResponse resolveSos(Long userId, Long id) {
        Store store = requireStore(userId);
        SosAlert alert = sosRepository.findById(id).orElseThrow(() -> ResourceNotFoundException.of("SOS alert", id));
        if (alert.getPartner().getStore() == null || !alert.getPartner().getStore().getId().equals(store.getId())) {
            throw ResourceNotFoundException.of("SOS alert", id);
        }
        return resolve(alert, userId);
    }

    SosResponse resolve(SosAlert alert, Long userId) {
        if (!alert.isResolved()) {
            alert.setResolved(true);
            alert.setResolvedAt(LocalDateTime.now(clock));
            alert.setResolvedBy(userRepository.getReferenceById(userId));
        }
        return toSos(alert);
    }

    // ---------------------------------------------------------------- reports

    @Transactional(readOnly = true)
    public StoreReportResponse report(Long userId, LocalDate from, LocalDate to) {
        Store store = requireStore(userId);
        if (to.isBefore(from)) {
            throw new BadRequestException("The end date must be on or after the start date");
        }
        if (from.plusDays(366).isBefore(to)) {
            throw new BadRequestException("Choose a period of at most one year");
        }
        List<Order> orders = orderRepository.findForStoreReport(store.getId(), from.atStartOfDay(),
                to.plusDays(1).atStartOfDay());
        List<Order> live = orders.stream().filter(o -> o.getStatus() != OrderStatus.CANCELLED).toList();
        List<Order> paid = live.stream().filter(o -> o.getPaymentStatus() == PaymentStatus.PAID).toList();
        List<Order> delivered = orders.stream().filter(o -> o.getStatus() == OrderStatus.DELIVERED).toList();
        BigDecimal revenue = paid.stream().map(Order::getTotal).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal aov = paid.isEmpty() ? BigDecimal.ZERO
                : revenue.divide(BigDecimal.valueOf(paid.size()), 2, RoundingMode.HALF_UP);
        long units = live.stream().flatMap(o -> o.getItems().stream()).mapToLong(OrderItem::getQuantity).sum();

        Double avgPack = averageMinutes(orders.stream().filter(o -> o.getPackedAt() != null)
                .map(o -> Duration.between(o.getCreatedAt(), o.getPackedAt())).toList());
        Double avgDelivery = averageMinutes(delivered.stream()
                .filter(o -> o.getPackedAt() != null && o.getDeliveredAt() != null)
                .map(o -> Duration.between(o.getPackedAt(), o.getDeliveredAt())).toList());
        List<Order> withSlot = delivered.stream()
                .filter(o -> o.getDeliveredAt() != null && o.getDeliverySlot() != null).toList();
        Double onTime = withSlot.isEmpty() ? null : round1(100.0 * withSlot.stream()
                .filter(o -> !o.getDeliveredAt().isAfter(o.getDeliveryDate().atTime(o.getDeliverySlot().getEndTime())))
                .count() / withSlot.size());

        Map<String, Long> writeOffs = new LinkedHashMap<>();
        for (Object[] row : movementRepository.sumByType(from.atStartOfDay(), to.plusDays(1).atStartOfDay())) {
            StockMovementType type = (StockMovementType) row[0];
            if (type == StockMovementType.DAMAGED || type == StockMovementType.EXPIRED) {
                writeOffs.put(type.name(), Math.abs(((Number) row[1]).longValue()));
            }
        }

        Map<String, long[]> qtyByProduct = new HashMap<>();
        Map<String, BigDecimal> revByProduct = new HashMap<>();
        for (Order o : live) {
            for (OrderItem i : o.getItems()) {
                qtyByProduct.computeIfAbsent(i.getProductName(), k -> new long[1])[0] += i.getQuantity();
                revByProduct.merge(i.getProductName(), i.getLineTotal(), BigDecimal::add);
            }
        }
        List<TopProduct> top = qtyByProduct.entrySet().stream()
                .sorted((a, b) -> Long.compare(b.getValue()[0], a.getValue()[0]))
                .limit(10)
                .map(e -> new TopProduct(e.getKey(), e.getValue()[0], MoneyUtil.scale(revByProduct.get(e.getKey()))))
                .toList();

        Map<LocalDate, List<Order>> byDay = orders.stream()
                .collect(Collectors.groupingBy(o -> o.getCreatedAt().toLocalDate()));
        List<DailyStoreStat> daily = new ArrayList<>();
        for (LocalDate d = from; !d.isAfter(to); d = d.plusDays(1)) {
            List<Order> day = byDay.getOrDefault(d, List.of());
            daily.add(new DailyStoreStat(d, day.size(),
                    day.stream().filter(o -> o.getStatus() == OrderStatus.DELIVERED).count(),
                    day.stream().filter(o -> o.getStatus() == OrderStatus.CANCELLED).count(),
                    MoneyUtil.scale(day.stream()
                            .filter(o -> o.getStatus() != OrderStatus.CANCELLED && o.getPaymentStatus() == PaymentStatus.PAID)
                            .map(Order::getTotal).reduce(BigDecimal.ZERO, BigDecimal::add))));
        }
        return new StoreReportResponse(from, to, orders.size(), delivered.size(),
                orders.size() - live.size(), MoneyUtil.scale(revenue), aov, units, avgPack, avgDelivery, onTime,
                writeOffs, top, daily);
    }

    /** Order-level CSV for the period (opens in Excel / Google Sheets). */
    @Transactional(readOnly = true)
    public String reportCsv(Long userId, LocalDate from, LocalDate to) {
        Store store = requireStore(userId);
        List<Order> orders = orderRepository.findForStoreReport(store.getId(), from.atStartOfDay(),
                to.plusDays(1).atStartOfDay());
        StringBuilder sb = new StringBuilder("Order number,Placed at,Status,Payment method,Payment status,Items,Units,"
                + "Total (INR),Customer,PIN code,Delivery date,Slot,Packed at,Delivered at\n");
        orders.stream().sorted(Comparator.comparing(Order::getCreatedAt)).forEach(o -> sb
                .append(o.getOrderNumber()).append(',')
                .append(o.getCreatedAt()).append(',')
                .append(o.getStatus()).append(',')
                .append(o.getPaymentMethod()).append(',')
                .append(o.getPaymentStatus()).append(',')
                .append(o.getItems().size()).append(',')
                .append(o.getItems().stream().mapToInt(OrderItem::getQuantity).sum()).append(',')
                .append(o.getTotal().toPlainString()).append(',')
                .append(csv(o.getShipName())).append(',')
                .append(o.getShipPincode()).append(',')
                .append(o.getDeliveryDate()).append(',')
                .append(csv(o.getSlotLabel())).append(',')
                .append(o.getPackedAt() == null ? "" : o.getPackedAt()).append(',')
                .append(o.getDeliveredAt() == null ? "" : o.getDeliveredAt()).append('\n'));
        return sb.toString();
    }

    // ---------------------------------------------------------------- mapping

    private StoreOrderCard toCard(Order o) {
        int units = o.getItems().stream().mapToInt(OrderItem::getQuantity).sum();
        int picked = o.getItems().stream().mapToInt(OrderItem::getPickedQuantity).sum();
        AssignmentInfo assignment = assignmentRepository
                .findFirstByOrderIdAndStatusInOrderByIdDesc(o.getId(), CURRENT_OR_DONE)
                .map(StoreOpsService::toAssignment).orElse(null);
        return new StoreOrderCard(o.getId(), o.getOrderNumber(), o.getStatus(), o.getPaymentMethod(),
                o.getPaymentStatus(), awaitingPayment(o), o.getTotal(), o.getItems().size(), units, picked,
                o.getShipName(), o.getShipPincode(), o.getDeliveryDate(), o.getSlotLabel(), o.isSameDay(),
                o.getCreatedAt(), o.getPackedAt(), assignment);
    }

    private StoreOrderDetail toDetail(Order o, Store store) {
        List<Long> productIds = o.getItems().stream().filter(i -> i.getProduct() != null)
                .map(i -> i.getProduct().getId()).distinct().toList();
        Map<Long, List<InventoryBatch>> fefo = stockService.fefoBatches(productIds);
        LocalDate today = today();
        List<PickItem> items = o.getItems().stream().map(i -> {
            List<PickBatch> suggested = i.getProduct() == null ? List.of()
                    : fefo.getOrDefault(i.getProduct().getId(), List.of()).stream().limit(3)
                    .map(b -> new PickBatch(b.getId(), b.getBatchCode(), b.getExpiryDate(), b.getQuantityRemaining(),
                            b.isExpiredOn(today)))
                    .toList();
            return new PickItem(i.getId(), i.getProduct() == null ? null : i.getProduct().getId(), i.getProductName(),
                    i.getImageUrl(), i.getUnitLabel(), i.getProduct() == null ? null : i.getProduct().getBarcode(),
                    i.getQuantity(), i.getPickedQuantity(), i.getPickedQuantity() >= i.getQuantity(), suggested);
        }).toList();
        ShippingAddress address = new ShippingAddress(o.getShipName(), o.getShipPhone(), o.getShipLine1(),
                o.getShipLine2(), o.getShipLandmark(), o.getShipCity(), o.getShipDistrict(), o.getShipState(),
                o.getShipPincode());
        List<StatusHistoryResponse> history = o.getStatusHistory().stream()
                .map(h -> new StatusHistoryResponse(h.getStatus(), h.getNote(), h.getChangedAt())).toList();
        List<AvailablePartner> available = o.getStatus() != OrderStatus.PACKED ? List.of()
                : fulfilmentService.rankedCandidates(store, Set.of()).stream()
                .map(p -> new AvailablePartner(p.getId(), p.getUser().getFullName(), p.getVehicleType(),
                        fulfilmentService.activeCount(p.getId()), round1(FulfilmentService.distanceKm(store, p))))
                .toList();
        boolean allPicked = items.stream().allMatch(PickItem::complete);
        // The pickup code is shown on the store screen / packing slip only once the order is packed.
        String pickupCode = o.getStatus() == OrderStatus.PACKED ? o.getPickupCode() : null;
        return new StoreOrderDetail(toCard(o), pickupCode, address, o.getNotes(), items, history, allPicked, available);
    }

    static AssignmentInfo toAssignment(DeliveryAssignment a) {
        DeliveryPartner p = a.getPartner();
        return new AssignmentInfo(a.getId(), a.getStatus(), p.getId(), p.getUser().getFullName(), p.getUser().getPhone(),
                p.getVehicleType(), p.getVehicleNumber(), a.getOfferedAt(), a.getRespondedAt(), a.getPickedUpAt());
    }

    StoreResponse toStore(Store s) {
        return new StoreResponse(s.getId(), s.getCode(), s.getName(), s.getAddress(), s.getCity(), s.getPincode(),
                s.getPhone(), s.getLatitude(), s.getLongitude(), s.getOpensAt(), s.getClosesAt(),
                s.isAcceptingOrders(), s.isActive(), zoneRepository.countByStoreId(s.getId()));
    }

    static SosResponse toSos(SosAlert s) {
        return new SosResponse(s.getId(), s.getPartner().getId(), s.getPartner().getUser().getFullName(),
                s.getPartner().getUser().getPhone(), s.getOrder() == null ? null : s.getOrder().getOrderNumber(),
                s.getLatitude(), s.getLongitude(), s.getMessage(), s.isResolved(), s.getCreatedAt(), s.getResolvedAt());
    }

    private Order requireOrder(Store store, Long orderId) {
        return orderRepository.findByIdAndStoreId(orderId, store.getId())
                .orElseThrow(() -> ResourceNotFoundException.of("Order", orderId));
    }

    private DeliveryPartner requirePartner(Store store, Long partnerId) {
        DeliveryPartner partner = partnerRepository.findById(partnerId)
                .orElseThrow(() -> ResourceNotFoundException.of("Delivery partner", partnerId));
        if (partner.getStore() == null || !partner.getStore().getId().equals(store.getId())) {
            throw ResourceNotFoundException.of("Delivery partner", partnerId);
        }
        return partner;
    }

    private static boolean awaitingPayment(Order o) {
        return o.getPaymentMethod() == PaymentMethod.RAZORPAY && o.getPaymentStatus() != PaymentStatus.PAID;
    }

    private static long count(List<Order> orders, OrderStatus status) {
        return orders.stream().filter(o -> o.getStatus() == status).count();
    }

    private static Double averageMinutes(List<Duration> durations) {
        if (durations.isEmpty()) {
            return null;
        }
        return round1(durations.stream().mapToLong(Duration::toSeconds).average().orElse(0) / 60.0);
    }

    static Double round1(Double value) {
        return value == null ? null : Math.round(value * 10) / 10.0;
    }

    private static String csv(String value) {
        if (value == null) {
            return "";
        }
        String v = value.replace("\"", "\"\"");
        // Neutralise spreadsheet formulas in user-entered text (CSV injection)
        if (!v.isEmpty() && "=+-@".indexOf(v.charAt(0)) >= 0) {
            v = "'" + v;
        }
        return "\"" + v + "\"";
    }

    private LocalDate today() {
        return LocalDate.now(clock);
    }
}
