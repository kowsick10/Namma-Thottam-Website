package com.nammathottam.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.util.List;

public final class CartDtos {

    private CartDtos() {
    }

    public record CartItemRequest(
            @NotNull(message = "Product is required") Long productId,
            @NotNull @Min(value = 1, message = "Quantity must be at least 1")
            @Max(value = 50, message = "You can add at most 50 of an item") Integer quantity) {
    }

    public record UpdateQuantityRequest(
            @NotNull @Min(value = 0, message = "Quantity cannot be negative")
            @Max(value = 50, message = "You can add at most 50 of an item") Integer quantity) {
    }

    public record MergeCartRequest(@NotNull @Size(max = 100) List<@Valid CartItemRequest> items) {
    }

    public record ApplyCouponRequest(@NotBlank(message = "Coupon code is required") @Size(max = 30) String code) {
    }

    public record CartItemResponse(Long productId, String name, String slug, String imageUrl, String categorySlug,
                                   String unitLabel, BigDecimal price, BigDecimal sellingPrice, int quantity,
                                   BigDecimal lineTotal, int stockQuantity, boolean available) {
    }

    /**
     * Fully priced cart. Delivery charge is only calculated when a PIN code is supplied,
     * otherwise {@code deliveryCharge} is null and the UI shows "calculated at checkout".
     */
    public record CartResponse(List<CartItemResponse> items,
                               int itemCount,
                               BigDecimal mrpTotal,
                               BigDecimal subtotal,
                               BigDecimal savings,
                               String couponCode,
                               String couponDescription,
                               String couponMessage,
                               BigDecimal discount,
                               String pincode,
                               BigDecimal deliveryCharge,
                               BigDecimal freeDeliveryAbove,
                               String deliveryMessage,
                               BigDecimal total,
                               boolean checkoutAllowed,
                               List<String> issues) {
    }
}
