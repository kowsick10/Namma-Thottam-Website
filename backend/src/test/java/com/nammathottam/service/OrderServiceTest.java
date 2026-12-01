package com.nammathottam.service;

import com.nammathottam.dto.OrderDtos.UpdateOrderStatusRequest;
import com.nammathottam.entity.*;
import com.nammathottam.exception.BadRequestException;
import com.nammathottam.repository.OrderRepository;
import com.nammathottam.repository.PaymentRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

class OrderServiceTest {

    private OrderRepository orderRepository;
    private PaymentRepository paymentRepository;
    private InventoryService inventoryService;
    private CouponService couponService;
    private OrderService service;
    private Order order;
    private Product product;

    @BeforeEach
    void setUp() {
        orderRepository = mock(OrderRepository.class);
        paymentRepository = mock(PaymentRepository.class);
        inventoryService = mock(InventoryService.class);
        couponService = mock(CouponService.class);
        service = new OrderService(orderRepository, paymentRepository, mock(CartService.class),
                mock(UserService.class), mock(DeliveryService.class), inventoryService, couponService,
                mock(NotificationService.class), TestFixtures.props("s", "w"),
                TestFixtures.clockAt(LocalDate.of(2026, 1, 10).atTime(10, 0)),
                mock(org.springframework.context.ApplicationEventPublisher.class));

        product = TestFixtures.product(5, "Gingelly Oil", "520.00", "469.00", 10);
        product.setSoldCount(7);
        order = new Order();
        order.setId(100L);
        order.setOrderNumber("NT260110123456");
        order.setUser(TestFixtures.user(1L));
        order.setStatus(OrderStatus.CONFIRMED);
        order.setPaymentMethod(PaymentMethod.RAZORPAY);
        order.setPaymentStatus(PaymentStatus.PAID);
        order.setTotal(new BigDecimal("938.00"));
        order.setCouponCode("WELCOME10");
        OrderItem item = new OrderItem();
        item.setProduct(product);
        item.setProductName(product.getName());
        item.setQuantity(2);
        item.setUnitPrice(new BigDecimal("469.00"));
        item.setLineTotal(new BigDecimal("938.00"));
        order.addItem(item);
        when(orderRepository.findById(100L)).thenReturn(Optional.of(order));
        when(orderRepository.findByOrderNumberAndUserId("NT260110123456", 1L)).thenReturn(Optional.of(order));
        when(paymentRepository.findByOrderIdOrderByCreatedAtDesc(100L)).thenReturn(List.of());
    }

    @Test
    void cancellingPaidOrderRestocksAndFlagsRefund() {
        var response = service.cancelMyOrder(1L, "NT260110123456", "Ordered by mistake");

        verify(inventoryService).release(5L, 2);
        verify(couponService).decrementUsage("WELCOME10");
        assertThat(product.getSoldCount()).isEqualTo(5);
        assertThat(response.status()).isEqualTo(OrderStatus.CANCELLED);
        assertThat(response.paymentStatus()).isEqualTo(PaymentStatus.REFUND_PENDING);
        assertThat(response.history()).last().extracting("status").isEqualTo(OrderStatus.CANCELLED);
    }

    @Test
    void customerCannotCancelOrderOutForDelivery() {
        order.setStatus(OrderStatus.OUT_FOR_DELIVERY);
        assertThatThrownBy(() -> service.cancelMyOrder(1L, "NT260110123456", null))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("out for delivery");
        verifyNoInteractions(inventoryService);
    }

    @Test
    void adminCannotSkipStatuses() {
        assertThatThrownBy(() -> service.adminUpdateStatus(100L,
                new UpdateOrderStatusRequest(OrderStatus.DELIVERED, null)))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void adminCannotConfirmUnpaidOnlineOrder() {
        order.setStatus(OrderStatus.PLACED);
        order.setPaymentStatus(PaymentStatus.PENDING);
        assertThatThrownBy(() -> service.adminUpdateStatus(100L,
                new UpdateOrderStatusRequest(OrderStatus.CONFIRMED, null)))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("not been verified");
    }

    @Test
    void deliveringCodOrderMarksItPaid() {
        order.setPaymentMethod(PaymentMethod.COD);
        order.setPaymentStatus(PaymentStatus.PENDING);
        order.setStatus(OrderStatus.OUT_FOR_DELIVERY);
        var response = service.adminUpdateStatus(100L, new UpdateOrderStatusRequest(OrderStatus.DELIVERED, null));
        assertThat(response.status()).isEqualTo(OrderStatus.DELIVERED);
        assertThat(response.paymentStatus()).isEqualTo(PaymentStatus.PAID);
    }

    @Test
    void cancelledUnpaidOrderGetsCancelledPaymentStatus() {
        order.setStatus(OrderStatus.PLACED);
        order.setPaymentStatus(PaymentStatus.PENDING);
        service.cancel(order, "Payment not completed");
        assertThat(order.getPaymentStatus()).isEqualTo(PaymentStatus.CANCELLED);
    }
}
