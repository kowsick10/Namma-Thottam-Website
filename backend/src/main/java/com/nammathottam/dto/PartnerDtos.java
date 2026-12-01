package com.nammathottam.dto;

import com.nammathottam.entity.*;
import com.nammathottam.util.ValidationPatterns;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/** Requests and responses for the delivery partner app, plus partner management in the admin console. */
public final class PartnerDtos {

    private PartnerDtos() {
    }

    public static final String IFSC = "^[A-Z]{4}0[A-Z0-9]{6}$";
    public static final String ACCOUNT_NUMBER = "^\\d{9,18}$";

    public record PartnerRegisterRequest(
            @NotBlank(message = "Full name is required") @Size(max = 120) String fullName,
            @NotBlank(message = "Email is required") @Email(message = "Enter a valid email") @Size(max = 160) String email,
            @NotBlank(message = "Mobile number is required")
            @Pattern(regexp = ValidationPatterns.PHONE, message = "Enter a valid 10 digit Indian mobile number") String phone,
            @NotBlank(message = "Password is required")
            @Pattern(regexp = ValidationPatterns.PASSWORD,
                    message = "Password must be 8-64 characters and contain a letter and a number") String password,
            @NotNull(message = "Vehicle type is required") VehicleType vehicleType,
            @Size(max = 20) String vehicleNumber,
            @Size(max = 30) String licenceNumber,
            @Size(max = 120) String bankAccountName,
            @Pattern(regexp = "^$|" + ACCOUNT_NUMBER, message = "Account number must be 9-18 digits") String bankAccountNumber,
            @Pattern(regexp = "^$|" + IFSC, message = "Enter a valid IFSC code, e.g. SBIN0001234") String bankIfsc) {
    }

    public record PartnerProfileUpdateRequest(
            @NotNull(message = "Vehicle type is required") VehicleType vehicleType,
            @Size(max = 20) String vehicleNumber,
            @Size(max = 30) String licenceNumber,
            @Size(max = 120) String bankAccountName,
            @Pattern(regexp = "^$|" + ACCOUNT_NUMBER, message = "Account number must be 9-18 digits") String bankAccountNumber,
            @Pattern(regexp = "^$|" + IFSC, message = "Enter a valid IFSC code, e.g. SBIN0001234") String bankIfsc) {
    }

    public record StoreContact(Long id, String name, String address, String phone, java.math.BigDecimal latitude,
                               java.math.BigDecimal longitude) {
    }

    public record PartnerStats(long deliveredTotal, long deliveredToday, Double averageRating, long ratingCount,
                               Double acceptanceRate, long offersAnswered) {
    }

    public record PartnerProfileResponse(Long id, String fullName, String email, String phone,
                                         VehicleType vehicleType, String vehicleNumber, String licenceNumber,
                                         KycStatus kycStatus, String kycNote, String bankAccountName,
                                         String bankAccountMasked, String bankIfsc, boolean bankVerified,
                                         boolean online, boolean canWork, StoreContact store,
                                         BigDecimal cashInHand, PartnerStats stats, String supportEmail) {
    }

    public record OnlineRequest(boolean online) {
    }

    public record LocationRequest(
            @NotNull @DecimalMin("-90") @DecimalMax("90") BigDecimal latitude,
            @NotNull @DecimalMin("-180") @DecimalMax("180") BigDecimal longitude) {
    }

    public record RejectRequest(@Size(max = 255) String reason) {
    }

    public record PickupRequest(@NotBlank(message = "Enter the pickup code from the packing slip")
                                @Pattern(regexp = "^\\d{4}$", message = "Pickup code has 4 digits") String pickupCode) {
    }

    public record DeliverRequest(
            @NotBlank(message = "Enter the delivery OTP from the customer")
            @Pattern(regexp = "^\\d{4}$", message = "Delivery OTP has 4 digits") String otp,
            @DecimalMin("0.0") @Digits(integer = 8, fraction = 2) BigDecimal cashCollected,
            @NotBlank(message = "Who received the order?") @Size(max = 60) String receivedBy,
            @Size(max = 255) String note,
            @DecimalMin("-90") @DecimalMax("90") BigDecimal latitude,
            @DecimalMin("-180") @DecimalMax("180") BigDecimal longitude) {
    }

    public record SosRequest(
            @DecimalMin("-90") @DecimalMax("90") BigDecimal latitude,
            @DecimalMin("-180") @DecimalMax("180") BigDecimal longitude,
            @Size(max = 255) String message) {
    }

    public record TaskResponse(Long assignmentId, AssignmentStatus status, String orderNumber, OrderStatus orderStatus,
                               LocalDateTime offeredAt, StoreContact store, String customerName,
                               String customerPhone, String deliveryAddress, String pincode, String landmark,
                               String notes, int itemCount, PaymentMethod paymentMethod, BigDecimal collectAmount,
                               BigDecimal estimatedEarning, LocalDate deliveryDate, String slotLabel) {
    }

    public record HistoryItem(Long assignmentId, String orderNumber, AssignmentStatus status, LocalDateTime offeredAt,
                              LocalDateTime deliveredAt, BigDecimal earning, BigDecimal cashCollected,
                              boolean cashSettled, Integer rating, String ratingComment, String area) {
    }

    public record EarningDay(LocalDate date, int deliveries, BigDecimal basePay, BigDecimal incentive, BigDecimal total) {
    }

    public record PayoutResponse(Long id, Long partnerId, String partnerName, BigDecimal amount, PayoutStatus status,
                                 String reference, String note, String bankAccountMasked, String bankIfsc,
                                 boolean bankVerified, LocalDateTime requestedAt, LocalDateTime processedAt) {
    }

    public record EarningsResponse(BigDecimal today, BigDecimal thisWeek, BigDecimal lifetime,
                                   BigDecimal lifetimeIncentives, BigDecimal paidOut, BigDecimal pendingPayout,
                                   BigDecimal availableBalance, BigDecimal cashInHand, BigDecimal minPayout,
                                   BigDecimal basePay, int incentiveTarget, BigDecimal incentiveBonus,
                                   int deliveriesToday, List<EarningDay> last7Days, List<PayoutResponse> payouts) {
    }

    public record PayoutRequest(@NotNull @DecimalMin(value = "1", message = "Enter an amount")
                                @Digits(integer = 8, fraction = 2) BigDecimal amount) {
    }

    // ---------------------------------------------------------------- admin

    public record AdminPartnerResponse(Long id, Long userId, String fullName, String email, String phone,
                                       boolean enabled, VehicleType vehicleType, String vehicleNumber,
                                       String licenceNumber, KycStatus kycStatus, String kycNote,
                                       String bankAccountName, String bankAccountMasked, String bankIfsc,
                                       boolean bankVerified, boolean online, Long storeId, String storeName,
                                       LocalDateTime createdAt) {
    }

    public record KycDecisionRequest(@NotNull KycStatus status, Long storeId, @Size(max = 255) String note) {
    }

    public record BankVerificationRequest(boolean verified) {
    }

    public record PayoutDecisionRequest(@NotNull PayoutStatus status, @Size(max = 60) String reference,
                                        @Size(max = 255) String note) {
    }

    public record CreateManagerRequest(
            @NotBlank(message = "Full name is required") @Size(max = 120) String fullName,
            @NotBlank(message = "Email is required") @Email(message = "Enter a valid email") @Size(max = 160) String email,
            @Pattern(regexp = "^$|" + ValidationPatterns.PHONE, message = "Enter a valid 10 digit mobile number") String phone,
            @NotBlank(message = "Password is required")
            @Pattern(regexp = ValidationPatterns.PASSWORD,
                    message = "Password must be 8-64 characters and contain a letter and a number") String password,
            @NotNull(message = "Store is required") Long storeId) {
    }

    public record ManagerResponse(Long id, String fullName, String email, String phone, boolean enabled,
                                  Long storeId, String storeName) {
    }

    public record UpdateManagerRequest(@NotNull(message = "Store is required") Long storeId, boolean enabled) {
    }

    // ---------------------------------------------------------------- customer tracking

    public record TrackingPartner(String name, String phone, VehicleType vehicleType, String vehicleNumber,
                                  BigDecimal latitude, BigDecimal longitude, LocalDateTime locationAt) {
    }

    public record TrackingResponse(String orderNumber, OrderStatus status, String deliveryOtp, String storeName,
                                   BigDecimal storeLatitude, BigDecimal storeLongitude, String assignmentStatus,
                                   TrackingPartner partner, boolean canRate, Integer rating, String ratingComment,
                                   LocalDateTime deliveredAt) {
    }

    public record RatingRequest(@NotNull @Min(1) @Max(5) Integer rating, @Size(max = 500) String comment) {
    }
}
