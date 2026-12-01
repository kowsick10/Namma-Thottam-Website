package com.nammathottam.dto;

import com.nammathottam.util.ValidationPatterns;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

public final class DeliveryDtos {

    private DeliveryDtos() {
    }

    public record PincodeCheckResponse(String pincode, boolean serviceable, boolean sameDayAvailable,
                                       String areaName, String district, BigDecimal deliveryCharge,
                                       BigDecimal freeDeliveryAbove, BigDecimal minOrderAmount,
                                       LocalTime sameDayCutoff, String message) {
    }

    public record SlotAvailability(Long slotId, String label, LocalTime startTime, LocalTime endTime,
                                   boolean available, String reason) {
    }

    public record DeliveryDay(LocalDate date, String label, boolean sameDay, List<SlotAvailability> slots) {
    }

    public record DeliveryOptionsResponse(String pincode, boolean serviceable, boolean sameDayPossible,
                                          String message, List<DeliveryDay> days) {
    }

    public record DeliveryZoneRequest(
            @NotBlank @Pattern(regexp = ValidationPatterns.TN_PINCODE, message = "Enter a valid Tamil Nadu PIN code") String pincode,
            @NotBlank(message = "Area name is required") @Size(max = 120) String areaName,
            @NotBlank(message = "District is required") @Size(max = 80) String district,
            boolean serviceable,
            boolean sameDayAvailable,
            @NotNull(message = "Same-day cutoff time is required") LocalTime sameDayCutoff,
            @NotNull @DecimalMin("0.0") BigDecimal deliveryCharge,
            @NotNull @DecimalMin("0.0") BigDecimal freeDeliveryAbove,
            @NotNull @DecimalMin("0.0") BigDecimal minOrderAmount,
            Long storeId) {
    }

    public record DeliveryZoneResponse(Long id, String pincode, String areaName, String district, boolean serviceable,
                                       boolean sameDayAvailable, LocalTime sameDayCutoff, BigDecimal deliveryCharge,
                                       BigDecimal freeDeliveryAbove, BigDecimal minOrderAmount, Long storeId,
                                       String storeName) {
    }

    public record DeliverySlotRequest(
            @NotBlank(message = "Label is required") @Size(max = 60) String label,
            @NotNull(message = "Start time is required") LocalTime startTime,
            @NotNull(message = "End time is required") LocalTime endTime,
            @NotNull @Min(value = 1, message = "Capacity must be at least 1") Integer maxOrders,
            boolean active) {
    }

    public record DeliverySlotResponse(Long id, String label, LocalTime startTime, LocalTime endTime,
                                       int maxOrders, boolean active) {
    }
}
