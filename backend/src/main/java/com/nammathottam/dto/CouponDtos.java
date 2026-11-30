package com.nammathottam.dto;

import com.nammathottam.entity.DiscountType;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public final class CouponDtos {

    private CouponDtos() {
    }

    public record CouponRequest(
            @NotBlank(message = "Coupon code is required")
            @Pattern(regexp = "^[A-Za-z0-9]{3,30}$", message = "Code must be 3-30 letters or digits") String code,
            @Size(max = 255) String description,
            @NotNull(message = "Discount type is required") DiscountType discountType,
            @NotNull @DecimalMin(value = "0.01", message = "Discount must be greater than zero") BigDecimal discountValue,
            @NotNull @DecimalMin("0.0") BigDecimal minOrderAmount,
            @DecimalMin("0.0") BigDecimal maxDiscount,
            LocalDateTime validFrom,
            LocalDateTime validTo,
            @Min(1) Integer usageLimit,
            boolean active) {
    }

    public record CouponResponse(Long id, String code, String description, DiscountType discountType,
                                 BigDecimal discountValue, BigDecimal minOrderAmount, BigDecimal maxDiscount,
                                 LocalDateTime validFrom, LocalDateTime validTo, Integer usageLimit, int usedCount,
                                 boolean active) {
    }
}
