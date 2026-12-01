package com.nammathottam.dto;

import com.nammathottam.entity.OrderStatus;
import com.nammathottam.entity.PaymentMethod;
import com.nammathottam.entity.PaymentStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public final class OrderDtos {

    private OrderDtos() {
    }

    public record PlaceOrderRequest(
            @NotNull(message = "Delivery address is required") Long addressId,
            @NotNull(message = "Payment method is required") PaymentMethod paymentMethod,
            @NotNull(message = "Delivery date is required") LocalDate deliveryDate,
            @NotNull(message = "Delivery slot is required") Long slotId,
            @Size(max = 500) String notes) {
    }

    public record CancelOrderRequest(@Size(max = 255) String reason) {
    }

    public record UpdateOrderStatusRequest(@NotNull(message = "Status is required") OrderStatus status,
                                           @Size(max = 255) String note) {
    }

    public record ShippingAddress(String name, String phone, String line1, String line2, String landmark,
                                  String city, String district, String state, String pincode) {
    }

    public record OrderItemResponse(Long productId, String productName, String productSlug, String imageUrl,
                                    String unitLabel, BigDecimal unitPrice, int quantity, BigDecimal lineTotal) {
    }

    public record StatusHistoryResponse(OrderStatus status, String note, LocalDateTime changedAt) {
    }

    public record OrderResponse(Long id, String orderNumber, OrderStatus status,
                                PaymentMethod paymentMethod, PaymentStatus paymentStatus,
                                BigDecimal subtotal, BigDecimal discount, BigDecimal deliveryCharge, BigDecimal total,
                                String couponCode, ShippingAddress shippingAddress,
                                LocalDate deliveryDate, String slotLabel, boolean sameDay,
                                String notes, String cancelReason,
                                List<OrderItemResponse> items, List<StatusHistoryResponse> history,
                                boolean cancellable, boolean paymentRetryAllowed,
                                String customerName, String customerEmail,
                                LocalDateTime createdAt, String storeName) {
    }

    public record OrderSummaryResponse(Long id, String orderNumber, OrderStatus status, PaymentMethod paymentMethod,
                                       PaymentStatus paymentStatus, BigDecimal total, int itemCount,
                                       String firstItemName, LocalDate deliveryDate, String slotLabel,
                                       String customerName, String pincode, LocalDateTime createdAt) {
    }
}
