package com.nammathottam.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.nammathottam.dto.PaymentDtos.VerifyPaymentRequest;
import com.nammathottam.entity.*;
import com.nammathottam.exception.BadRequestException;
import com.nammathottam.repository.PaymentRepository;
import com.nammathottam.util.HmacUtil;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.client.RestClient;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class PaymentServiceTest {

    private static final String SECRET = "test_key_secret";
    private static final String WEBHOOK_SECRET = "test_webhook_secret";

    private PaymentRepository paymentRepository;
    private OrderService orderService;
    private PaymentService service;
    private Order order;
    private Payment payment;

    @BeforeEach
    void setUp() {
        paymentRepository = mock(PaymentRepository.class);
        orderService = mock(OrderService.class);
        RazorpayGateway gateway = new RazorpayGateway(RestClient.create(), TestFixtures.props(SECRET, WEBHOOK_SECRET));
        service = new PaymentService(paymentRepository, orderService, gateway, new ObjectMapper());

        order = new Order();
        order.setId(10L);
        order.setOrderNumber("NT260110000001");
        order.setUser(TestFixtures.user(1L));
        order.setStatus(OrderStatus.PLACED);
        order.setPaymentMethod(PaymentMethod.RAZORPAY);
        order.setPaymentStatus(PaymentStatus.PENDING);
        order.setSubtotal(new BigDecimal("500.00"));
        order.setTotal(new BigDecimal("500.00"));
        order.setDeliveryDate(LocalDate.of(2026, 1, 10));

        payment = new Payment();
        payment.setOrder(order);
        payment.setMethod(PaymentMethod.RAZORPAY);
        payment.setStatus(PaymentStatus.PENDING);
        payment.setAmount(order.getTotal());
        payment.setRazorpayOrderId("order_ABC");

        when(orderService.requireOwned(1L, order.getOrderNumber())).thenReturn(order);
        when(paymentRepository.findByRazorpayOrderId("order_ABC")).thenReturn(Optional.of(payment));
    }

    @Test
    void validSignatureMarksOrderPaidAndConfirmed() {
        String signature = HmacUtil.hmacSha256Hex("order_ABC|pay_XYZ", SECRET);
        var response = service.verify(1L, new VerifyPaymentRequest(order.getOrderNumber(), "order_ABC", "pay_XYZ", signature));

        assertThat(payment.getStatus()).isEqualTo(PaymentStatus.PAID);
        assertThat(payment.getRazorpayPaymentId()).isEqualTo("pay_XYZ");
        assertThat(response.paymentStatus()).isEqualTo(PaymentStatus.PAID);
        assertThat(response.status()).isEqualTo(OrderStatus.CONFIRMED);
    }

    @Test
    void tamperedSignatureIsRejectedAndOrderIsNotPaid() {
        String forged = HmacUtil.hmacSha256Hex("order_ABC|pay_XYZ", "wrong-secret");
        assertThatThrownBy(() -> service.verify(1L,
                new VerifyPaymentRequest(order.getOrderNumber(), "order_ABC", "pay_XYZ", forged)))
                .isInstanceOf(BadRequestException.class);

        assertThat(payment.getStatus()).isEqualTo(PaymentStatus.FAILED);
        assertThat(order.getPaymentStatus()).isEqualTo(PaymentStatus.FAILED);
        assertThat(order.getStatus()).isEqualTo(OrderStatus.PLACED);
    }

    @Test
    void paymentArrivingAfterCancellationIsFlaggedForRefund() {
        order.setStatus(OrderStatus.CANCELLED);
        String signature = HmacUtil.hmacSha256Hex("order_ABC|pay_XYZ", SECRET);
        service.verify(1L, new VerifyPaymentRequest(order.getOrderNumber(), "order_ABC", "pay_XYZ", signature));
        assertThat(order.getPaymentStatus()).isEqualTo(PaymentStatus.REFUND_PENDING);
        assertThat(order.getStatus()).isEqualTo(OrderStatus.CANCELLED);
    }

    @Test
    void webhookWithValidSignatureCapturesPayment() {
        String body = """
                {"event":"payment.captured","payload":{"payment":{"entity":{"id":"pay_WH","order_id":"order_ABC"}}}}
                """;
        boolean ok = service.handleWebhook(body, HmacUtil.hmacSha256Hex(body, WEBHOOK_SECRET));
        assertThat(ok).isTrue();
        assertThat(payment.getStatus()).isEqualTo(PaymentStatus.PAID);
        assertThat(order.getStatus()).isEqualTo(OrderStatus.CONFIRMED);
    }

    @Test
    void webhookWithInvalidSignatureIsIgnored() {
        String body = """
                {"event":"payment.captured","payload":{"payment":{"entity":{"id":"pay_WH","order_id":"order_ABC"}}}}
                """;
        assertThat(service.handleWebhook(body, "bad-signature")).isFalse();
        assertThat(payment.getStatus()).isEqualTo(PaymentStatus.PENDING);
    }
}
