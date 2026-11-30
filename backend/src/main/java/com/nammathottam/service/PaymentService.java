package com.nammathottam.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nammathottam.dto.CommonDtos.PageResponse;
import com.nammathottam.dto.OrderDtos.OrderResponse;
import com.nammathottam.dto.PaymentDtos.*;
import com.nammathottam.entity.*;
import com.nammathottam.exception.BadRequestException;
import com.nammathottam.exception.ResourceNotFoundException;
import com.nammathottam.repository.PaymentRepository;
import com.nammathottam.util.DtoMapper;
import com.nammathottam.util.MoneyUtil;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;

/**
 * Razorpay flow:
 * <ol>
 *   <li>Customer places an order (status PLACED, payment PENDING).</li>
 *   <li>{@link #createRazorpayOrder} creates a Razorpay order on the server and returns only the public key id.</li>
 *   <li>Browser opens Razorpay Checkout; on success it posts the ids + signature to {@link #verify}.</li>
 *   <li>The signature is verified with the secret key on the server. Only then is the order marked PAID/CONFIRMED.</li>
 *   <li>The webhook ({@link #handleWebhook}) is a second, independent confirmation channel for payments
 *       where the browser closed before step 3.</li>
 * </ol>
 */
@Service
public class PaymentService {

    private static final Logger log = LoggerFactory.getLogger(PaymentService.class);

    private final PaymentRepository paymentRepository;
    private final OrderService orderService;
    private final RazorpayGateway gateway;
    private final ObjectMapper objectMapper;

    public PaymentService(PaymentRepository paymentRepository, OrderService orderService, RazorpayGateway gateway,
                          ObjectMapper objectMapper) {
        this.paymentRepository = paymentRepository;
        this.orderService = orderService;
        this.gateway = gateway;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public RazorpayOrderResponse createRazorpayOrder(Long userId, String orderNumber) {
        Order order = orderService.requireOwned(userId, orderNumber);
        if (order.getPaymentStatus() == PaymentStatus.PAID) {
            throw new BadRequestException("This order is already paid");
        }
        if (!DtoMapper.isPaymentRetryAllowed(order)) {
            throw new BadRequestException("Online payment is not possible for this order");
        }
        long amountInPaise = MoneyUtil.toPaise(order.getTotal());
        String razorpayOrderId = gateway.createOrder(amountInPaise, order.getOrderNumber(),
                Map.of("order_number", order.getOrderNumber()));

        Payment payment = new Payment();
        payment.setOrder(order);
        payment.setMethod(PaymentMethod.RAZORPAY);
        payment.setStatus(PaymentStatus.PENDING);
        payment.setAmount(order.getTotal());
        payment.setRazorpayOrderId(razorpayOrderId);
        paymentRepository.save(payment);

        if (order.getPaymentStatus() == PaymentStatus.FAILED) {
            order.setPaymentStatus(PaymentStatus.PENDING);
        }
        User user = order.getUser();
        return new RazorpayOrderResponse(gateway.keyId(), razorpayOrderId, amountInPaise, "INR",
                order.getOrderNumber(), user.getFullName(), user.getEmail(), order.getShipPhone());
    }

    /** noRollbackFor keeps the FAILED status when the signature check rejects the payment. */
    @Transactional(noRollbackFor = BadRequestException.class)
    public OrderResponse verify(Long userId, VerifyPaymentRequest req) {
        Order order = orderService.requireOwned(userId, req.orderNumber());
        Payment payment = paymentRepository.findByRazorpayOrderId(req.razorpayOrderId())
                .filter(p -> p.getOrder().getId().equals(order.getId()))
                .orElseThrow(() -> new BadRequestException("Payment does not belong to this order"));

        if (payment.getStatus() == PaymentStatus.PAID) {
            return DtoMapper.toOrder(order); // idempotent - already verified (e.g. by webhook)
        }
        if (!gateway.verifyPaymentSignature(req.razorpayOrderId(), req.razorpayPaymentId(), req.razorpaySignature())) {
            payment.setStatus(PaymentStatus.FAILED);
            payment.setFailureReason("Signature verification failed");
            if (order.getPaymentStatus() != PaymentStatus.PAID) {
                order.setPaymentStatus(PaymentStatus.FAILED);
            }
            log.warn("Invalid Razorpay signature for order {}", order.getOrderNumber());
            throw new BadRequestException("Payment could not be verified. If money was debited it will be refunded automatically.");
        }
        payment.setRazorpayPaymentId(req.razorpayPaymentId());
        payment.setRazorpaySignature(req.razorpaySignature());
        markPaid(order, payment);
        return DtoMapper.toOrder(order);
    }

    @Transactional
    public OrderResponse recordFailure(Long userId, PaymentFailureRequest req) {
        Order order = orderService.requireOwned(userId, req.orderNumber());
        Payment payment = paymentRepository.findByRazorpayOrderId(req.razorpayOrderId())
                .filter(p -> p.getOrder().getId().equals(order.getId()))
                .orElseThrow(() -> new BadRequestException("Payment does not belong to this order"));
        if (payment.getStatus() == PaymentStatus.PENDING) {
            payment.setStatus(PaymentStatus.FAILED);
            payment.setFailureReason(req.reason() == null || req.reason().isBlank() ? "Payment cancelled" : req.reason());
            if (order.getPaymentStatus() == PaymentStatus.PENDING) {
                order.setPaymentStatus(PaymentStatus.FAILED);
            }
        }
        return DtoMapper.toOrder(order);
    }

    /**
     * Razorpay webhook. The raw body signature is verified with the webhook secret before anything is trusted.
     *
     * @return true when the signature was valid
     */
    @Transactional
    public boolean handleWebhook(String rawBody, String signature) {
        if (!gateway.verifyWebhookSignature(rawBody, signature)) {
            return false;
        }
        try {
            JsonNode root = objectMapper.readTree(rawBody);
            String event = root.path("event").asText();
            JsonNode entity = root.path("payload").path("payment").path("entity");
            String razorpayOrderId = entity.path("order_id").asText(null);
            String razorpayPaymentId = entity.path("id").asText(null);
            if (razorpayOrderId == null) {
                return true;
            }
            paymentRepository.findByRazorpayOrderId(razorpayOrderId).ifPresent(payment -> {
                switch (event) {
                    case "payment.captured", "order.paid" -> {
                        if (payment.getStatus() != PaymentStatus.PAID) {
                            payment.setRazorpayPaymentId(razorpayPaymentId);
                            markPaid(payment.getOrder(), payment);
                            log.info("Webhook confirmed payment for order {}", payment.getOrder().getOrderNumber());
                        }
                    }
                    case "payment.failed" -> {
                        if (payment.getStatus() == PaymentStatus.PENDING) {
                            payment.setStatus(PaymentStatus.FAILED);
                            payment.setRazorpayPaymentId(razorpayPaymentId);
                            payment.setFailureReason(entity.path("error_description").asText("Payment failed"));
                            if (payment.getOrder().getPaymentStatus() == PaymentStatus.PENDING) {
                                payment.getOrder().setPaymentStatus(PaymentStatus.FAILED);
                            }
                        }
                    }
                    default -> log.debug("Ignoring Razorpay webhook event {}", event);
                }
            });
            return true;
        } catch (Exception e) {
            log.error("Could not process Razorpay webhook", e);
            return true; // signature was valid; acknowledge so Razorpay does not retry forever
        }
    }

    private void markPaid(Order order, Payment payment) {
        payment.setStatus(PaymentStatus.PAID);
        payment.setFailureReason(null);
        if (order.getStatus() == OrderStatus.CANCELLED) {
            // Money arrived after the order was auto-cancelled: keep the record and flag it for refund.
            order.setPaymentStatus(PaymentStatus.REFUND_PENDING);
            order.addHistory(OrderStatus.CANCELLED, "Payment received after cancellation - refund initiated");
            return;
        }
        order.setPaymentStatus(PaymentStatus.PAID);
        if (order.getStatus() == OrderStatus.PLACED) {
            order.setStatus(OrderStatus.CONFIRMED);
            order.addHistory(OrderStatus.CONFIRMED, "Payment received - order confirmed");
        }
    }

    @Transactional(readOnly = true)
    public List<PaymentResponse> myPayments(Long userId) {
        return paymentRepository.findByUserId(userId).stream().map(DtoMapper::toPayment).toList();
    }

    @Transactional(readOnly = true)
    public PageResponse<PaymentResponse> adminSearch(PaymentStatus status, int page, int size) {
        var result = paymentRepository.adminSearch(status,
                PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100)));
        return PageResponse.of(result, DtoMapper::toPayment);
    }

    public Payment require(Long id) {
        return paymentRepository.findById(id).orElseThrow(() -> ResourceNotFoundException.of("Payment", id));
    }
}
