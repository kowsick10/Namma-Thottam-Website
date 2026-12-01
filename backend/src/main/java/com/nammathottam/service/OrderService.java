package com.nammathottam.service;

import com.nammathottam.config.AppProperties;
import com.nammathottam.dto.CommonDtos.PageResponse;
import com.nammathottam.dto.OrderDtos.*;
import com.nammathottam.entity.*;
import com.nammathottam.exception.BadRequestException;
import com.nammathottam.exception.ResourceNotFoundException;
import com.nammathottam.repository.OrderRepository;
import com.nammathottam.repository.PaymentRepository;
import com.nammathottam.util.DtoMapper;
import com.nammathottam.util.MoneyUtil;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
public class OrderService {

    private static final Logger log = LoggerFactory.getLogger(OrderService.class);
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final DateTimeFormatter NUMBER_DATE = DateTimeFormatter.ofPattern("yyMMdd");

    /** Allowed admin status transitions. CANCELLED and DELIVERED are final. */
    static final Map<OrderStatus, Set<OrderStatus>> TRANSITIONS = Map.of(
            OrderStatus.PLACED, EnumSet.of(OrderStatus.CONFIRMED, OrderStatus.CANCELLED),
            OrderStatus.CONFIRMED, EnumSet.of(OrderStatus.PACKED, OrderStatus.CANCELLED),
            OrderStatus.PACKED, EnumSet.of(OrderStatus.OUT_FOR_DELIVERY, OrderStatus.CANCELLED),
            OrderStatus.OUT_FOR_DELIVERY, EnumSet.of(OrderStatus.DELIVERED, OrderStatus.CANCELLED),
            OrderStatus.DELIVERED, EnumSet.noneOf(OrderStatus.class),
            OrderStatus.CANCELLED, EnumSet.noneOf(OrderStatus.class));

    private final OrderRepository orderRepository;
    private final PaymentRepository paymentRepository;
    private final CartService cartService;
    private final UserService userService;
    private final DeliveryService deliveryService;
    private final InventoryService inventoryService;
    private final CouponService couponService;
    private final NotificationService notificationService;
    private final AppProperties props;
    private final Clock clock;
    private final ApplicationEventPublisher events;

    public OrderService(OrderRepository orderRepository, PaymentRepository paymentRepository, CartService cartService,
                        UserService userService, DeliveryService deliveryService, InventoryService inventoryService,
                        CouponService couponService, NotificationService notificationService, AppProperties props,
                        Clock clock, ApplicationEventPublisher events) {
        this.events = events;
        this.orderRepository = orderRepository;
        this.paymentRepository = paymentRepository;
        this.cartService = cartService;
        this.userService = userService;
        this.deliveryService = deliveryService;
        this.inventoryService = inventoryService;
        this.couponService = couponService;
        this.notificationService = notificationService;
        this.props = props;
        this.clock = clock;
    }

    // ---------------------------------------------------------------- customer

    /**
     * Places an order from the customer's server-side cart. Everything is re-validated here: address ownership,
     * PIN code serviceability, slot availability and cutoff, stock (reserved atomically), coupon and totals.
     */
    @Transactional
    public OrderResponse placeOrder(Long userId, PlaceOrderRequest req) {
        User user = userService.requireUser(userId);
        Address address = userService.requireAddress(userId, req.addressId());
        Cart cart = cartService.getOrCreate(userId);
        if (cart.getItems().isEmpty()) {
            throw new BadRequestException("Your cart is empty");
        }

        DeliveryZone zone = deliveryService.requireServiceableZone(address.getPincode());
        Store store = zone.getStore();
        if (store != null && !store.isTakingOrders()) {
            throw new BadRequestException("Our store serving " + zone.getAreaName()
                    + " is not accepting new orders right now. Please try again a little later.");
        }
        DeliveryService.SlotSelection selection = deliveryService.validateSelection(zone, req.deliveryDate(), req.slotId());

        CartService.Pricing pricing = cartService.price(cart, address.getPincode());
        if (!pricing.issues().isEmpty()) {
            throw new BadRequestException(pricing.issues().get(0));
        }
        if (cart.getCouponCode() != null && (pricing.coupon() == null || !pricing.coupon().valid())) {
            throw new BadRequestException("Coupon " + cart.getCouponCode() + " can no longer be applied: "
                    + (pricing.coupon() == null ? "invalid coupon" : pricing.coupon().message())
                    + ". Remove it and try again.");
        }

        Order order = new Order();
        order.setOrderNumber(newOrderNumber());
        order.setUser(user);
        order.setStatus(OrderStatus.PLACED);
        order.setPaymentMethod(req.paymentMethod());
        order.setPaymentStatus(PaymentStatus.PENDING);
        order.setSubtotal(pricing.subtotal());
        order.setDiscount(pricing.discount());
        order.setDeliveryCharge(pricing.deliveryCharge());
        order.setTotal(pricing.total());
        order.setCouponCode(cart.getCouponCode());
        order.setShipName(address.getFullName());
        order.setShipPhone(address.getPhone());
        order.setShipLine1(address.getLine1());
        order.setShipLine2(address.getLine2());
        order.setShipLandmark(address.getLandmark());
        order.setShipCity(address.getCity());
        order.setShipDistrict(address.getDistrict());
        order.setShipState(address.getState());
        order.setShipPincode(address.getPincode());
        order.setDeliveryDate(selection.date());
        order.setDeliverySlot(selection.slot());
        order.setSlotLabel(selection.slot().getLabel());
        order.setSameDay(selection.sameDay());
        order.setNotes(req.notes());
        order.setStore(store);
        order.setDeliveryOtp(fourDigitCode());
        order.setPickupCode(fourDigitCode());
        order.setCreatedAt(LocalDateTime.now(clock));

        for (CartItem ci : cart.getItems()) {
            Product p = ci.getProduct();
            inventoryService.reserve(p, ci.getQuantity());
            p.setSoldCount(p.getSoldCount() + ci.getQuantity());
            OrderItem oi = new OrderItem();
            oi.setProduct(p);
            oi.setProductName(p.getName());
            oi.setImageUrl(DtoMapper.primaryImage(p));
            oi.setUnitLabel(DtoMapper.unitLabel(p.getUnitQuantity(), p.getUnit()));
            oi.setUnitPrice(p.getSellingPrice());
            oi.setQuantity(ci.getQuantity());
            oi.setLineTotal(MoneyUtil.scale(p.getSellingPrice().multiply(BigDecimal.valueOf(ci.getQuantity()))));
            order.addItem(oi);
        }
        if (pricing.coupon() != null && pricing.coupon().valid()) {
            couponService.incrementUsage(pricing.coupon().coupon());
        }
        order.addHistory(OrderStatus.PLACED, req.paymentMethod() == PaymentMethod.COD
                ? "Order placed - Cash on Delivery"
                : "Order placed - awaiting online payment");
        orderRepository.save(order);

        if (req.paymentMethod() == PaymentMethod.COD) {
            Payment payment = new Payment();
            payment.setOrder(order);
            payment.setMethod(PaymentMethod.COD);
            payment.setStatus(PaymentStatus.PENDING);
            payment.setAmount(order.getTotal());
            paymentRepository.save(payment);
        }

        cart.getItems().clear();
        cart.setCouponCode(null);

        notificationService.sendOrderPlaced(user.getEmail(), user.getFullName(), order.getOrderNumber(),
                order.getTotal().toPlainString());
        return DtoMapper.toOrder(order);
    }

    @Transactional(readOnly = true)
    public PageResponse<OrderSummaryResponse> myOrders(Long userId, int page, int size) {
        var result = orderRepository.findByUserIdOrderByCreatedAtDesc(userId,
                PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 50)));
        return PageResponse.of(result, DtoMapper::toOrderSummary);
    }

    @Transactional(readOnly = true)
    public OrderResponse getMyOrder(Long userId, String orderNumber) {
        return DtoMapper.toOrder(requireOwned(userId, orderNumber));
    }

    @Transactional
    public OrderResponse cancelMyOrder(Long userId, String orderNumber, String reason) {
        Order order = requireOwned(userId, orderNumber);
        if (!DtoMapper.isCancellable(order)) {
            throw new BadRequestException("This order can no longer be cancelled because it is " + readable(order.getStatus()));
        }
        cancel(order, reason == null || reason.isBlank() ? "Cancelled by customer" : "Cancelled by customer: " + reason.trim());
        return DtoMapper.toOrder(order);
    }

    public Order requireOwned(Long userId, String orderNumber) {
        return orderRepository.findByOrderNumberAndUserId(orderNumber, userId)
                .orElseThrow(() -> ResourceNotFoundException.of("Order", orderNumber));
    }

    // ---------------------------------------------------------------- admin

    @Transactional(readOnly = true)
    public PageResponse<OrderSummaryResponse> adminSearch(OrderStatus status, String q, LocalDate date, int page, int size) {
        var result = orderRepository.adminSearch(status, q == null ? "" : q.trim(), date,
                PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100)));
        return PageResponse.of(result, DtoMapper::toOrderSummary);
    }

    @Transactional(readOnly = true)
    public OrderResponse adminGet(Long id) {
        return DtoMapper.toOrder(require(id));
    }

    @Transactional
    public OrderResponse adminUpdateStatus(Long id, UpdateOrderStatusRequest req) {
        Order order = require(id);
        transition(order, req.status(), req.note());
        return DtoMapper.toOrder(order);
    }

    /**
     * The single place an order moves through its lifecycle. Used by the admin console, the store dashboard
     * and the delivery partner app, so payment checks, history and fulfilment side effects (FEFO batch
     * consumption, partner assignment) apply the same way whoever makes the change.
     */
    @Transactional
    public void transition(Order order, OrderStatus target, String note) {
        if (order.getStatus() == target) {
            return;
        }
        if (!TRANSITIONS.get(order.getStatus()).contains(target)) {
            throw new BadRequestException("Cannot change status from " + readable(order.getStatus()) + " to " + readable(target));
        }
        if (target == OrderStatus.CANCELLED) {
            cancel(order, note == null || note.isBlank() ? "Cancelled by Namma Thottam" : note);
            return;
        }
        if (order.getPaymentMethod() == PaymentMethod.RAZORPAY && order.getPaymentStatus() != PaymentStatus.PAID) {
            throw new BadRequestException("Online payment for this order has not been verified yet");
        }
        OrderStatus from = order.getStatus();
        order.setStatus(target);
        order.addHistory(target, note == null || note.isBlank() ? defaultNote(target) : note);
        LocalDateTime now = LocalDateTime.now(clock);
        if (target == OrderStatus.PACKED) {
            order.setPackedAt(now);
        }
        if (target == OrderStatus.DELIVERED) {
            order.setDeliveredAt(now);
            if (order.getPaymentMethod() == PaymentMethod.COD) {
                order.setPaymentStatus(PaymentStatus.PAID);
                paymentRepository.findByOrderIdOrderByCreatedAtDesc(order.getId()).stream()
                        .filter(p -> p.getMethod() == PaymentMethod.COD)
                        .findFirst()
                        .ifPresent(p -> p.setStatus(PaymentStatus.PAID));
            }
        }
        events.publishEvent(new OrderStatusChangedEvent(order, from, target));
    }

    @Transactional
    public OrderResponse adminMarkRefunded(Long id) {
        Order order = require(id);
        if (order.getPaymentStatus() != PaymentStatus.REFUND_PENDING) {
            throw new BadRequestException("Only orders with a pending refund can be marked as refunded");
        }
        order.setPaymentStatus(PaymentStatus.REFUNDED);
        paymentRepository.findByOrderIdOrderByCreatedAtDesc(order.getId()).stream()
                .filter(p -> p.getStatus() == PaymentStatus.PAID || p.getStatus() == PaymentStatus.REFUND_PENDING)
                .forEach(p -> p.setStatus(PaymentStatus.REFUNDED));
        order.addHistory(OrderStatus.CANCELLED, "Refund of ₹" + order.getTotal().toPlainString() + " completed");
        return DtoMapper.toOrder(order);
    }

    private Order require(Long id) {
        return orderRepository.findById(id).orElseThrow(() -> ResourceNotFoundException.of("Order", id));
    }

    // ---------------------------------------------------------------- shared

    /** Cancels the order, puts reserved stock back and settles the payment state. */
    @Transactional
    public void cancel(Order order, String reason) {
        if (order.getStatus() == OrderStatus.CANCELLED) {
            return;
        }
        for (OrderItem item : order.getItems()) {
            if (item.getProduct() != null) {
                inventoryService.release(item.getProduct().getId(), item.getQuantity());
                Product p = item.getProduct();
                p.setSoldCount(Math.max(0, p.getSoldCount() - item.getQuantity()));
            }
        }
        couponService.decrementUsage(order.getCouponCode());
        OrderStatus from = order.getStatus();
        order.setStatus(OrderStatus.CANCELLED);
        order.setCancelReason(reason);
        if (order.getPaymentStatus() == PaymentStatus.PAID) {
            order.setPaymentStatus(PaymentStatus.REFUND_PENDING);
            reason = reason + ". Refund of ₹" + order.getTotal().toPlainString() + " will be processed in 5-7 working days";
        } else {
            order.setPaymentStatus(PaymentStatus.CANCELLED);
            paymentRepository.findByOrderIdOrderByCreatedAtDesc(order.getId()).stream()
                    .filter(p -> p.getStatus() == PaymentStatus.PENDING)
                    .forEach(p -> p.setStatus(PaymentStatus.CANCELLED));
        }
        order.addHistory(OrderStatus.CANCELLED, reason.length() > 255 ? reason.substring(0, 255) : reason);
        events.publishEvent(new OrderStatusChangedEvent(order, from, OrderStatus.CANCELLED));
    }

    /** Releases stock held by online orders that were never paid. */
    @Scheduled(fixedDelayString = "PT5M", initialDelayString = "PT1M")
    @Transactional
    public void cancelStaleUnpaidOrders() {
        LocalDateTime before = LocalDateTime.now(clock).minusMinutes(props.orders().unpaidTimeoutMinutes());
        List<Order> stale = orderRepository.findStaleUnpaid(PaymentMethod.RAZORPAY,
                List.of(PaymentStatus.PENDING, PaymentStatus.FAILED), OrderStatus.PLACED, before);
        for (Order order : stale) {
            cancel(order, "Payment not completed within " + props.orders().unpaidTimeoutMinutes() + " minutes");
            log.info("Auto-cancelled unpaid order {}", order.getOrderNumber());
        }
    }

    private String newOrderNumber() {
        String prefix = "NT" + LocalDate.now(clock).format(NUMBER_DATE);
        String candidate;
        do {
            candidate = prefix + String.format("%06d", RANDOM.nextInt(1_000_000));
        } while (orderRepository.existsByOrderNumber(candidate));
        return candidate;
    }

    private static String fourDigitCode() {
        return String.format("%04d", RANDOM.nextInt(10_000));
    }

    private static String defaultNote(OrderStatus status) {
        return switch (status) {
            case CONFIRMED -> "Order confirmed";
            case PACKED -> "Your items are packed and ready";
            case OUT_FOR_DELIVERY -> "Out for delivery";
            case DELIVERED -> "Delivered. Enjoy your natural goodness!";
            default -> status.name();
        };
    }

    private static String readable(OrderStatus status) {
        return status.name().replace('_', ' ').toLowerCase();
    }
}
