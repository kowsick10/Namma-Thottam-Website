package com.nammathottam.dto;

import com.nammathottam.entity.*;
import com.nammathottam.util.ValidationPatterns;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.Map;

/** Requests and responses for the dark store (store manager) dashboard. */
public final class StoreDtos {

    private StoreDtos() {
    }

    // ---------------------------------------------------------------- store profile

    public record StoreResponse(Long id, String code, String name, String address, String city, String pincode,
                                String phone, BigDecimal latitude, BigDecimal longitude, LocalTime opensAt,
                                LocalTime closesAt, boolean acceptingOrders, boolean active, long zoneCount) {
    }

    public record StoreRequest(
            @NotBlank(message = "Store code is required") @Size(max = 20) String code,
            @NotBlank(message = "Store name is required") @Size(max = 120) String name,
            @NotBlank(message = "Address is required") @Size(max = 300) String address,
            @NotBlank(message = "City is required") @Size(max = 80) String city,
            @NotBlank @Pattern(regexp = ValidationPatterns.TN_PINCODE, message = "Enter a valid Tamil Nadu PIN code") String pincode,
            @Pattern(regexp = "^$|" + ValidationPatterns.PHONE, message = "Enter a valid 10 digit mobile number") String phone,
            @DecimalMin("-90") @DecimalMax("90") BigDecimal latitude,
            @DecimalMin("-180") @DecimalMax("180") BigDecimal longitude,
            @NotNull(message = "Opening time is required") LocalTime opensAt,
            @NotNull(message = "Closing time is required") LocalTime closesAt,
            boolean acceptingOrders,
            boolean active) {
    }

    public record StoreSettingsRequest(
            boolean acceptingOrders,
            @NotNull LocalTime opensAt,
            @NotNull LocalTime closesAt,
            @Pattern(regexp = "^$|" + ValidationPatterns.PHONE, message = "Enter a valid 10 digit mobile number") String phone) {
    }

    // ---------------------------------------------------------------- dashboard

    public record StoreDashboardResponse(StoreResponse store,
                                         long newOrders,
                                         long picking,
                                         long awaitingPickup,
                                         long outForDelivery,
                                         long deliveredToday,
                                         long cancelledToday,
                                         BigDecimal salesToday,
                                         long lowStockCount,
                                         long expiringSoonCount,
                                         long partnersOnline,
                                         long openSosAlerts,
                                         List<StoreOrderCard> queue) {
    }

    // ---------------------------------------------------------------- orders

    public record AssignmentInfo(Long id, AssignmentStatus status, Long partnerId, String partnerName,
                                 String partnerPhone, VehicleType vehicleType, String vehicleNumber,
                                 LocalDateTime offeredAt, LocalDateTime respondedAt, LocalDateTime pickedUpAt) {
    }

    public record StoreOrderCard(Long id, String orderNumber, OrderStatus status, PaymentMethod paymentMethod,
                                 PaymentStatus paymentStatus, boolean awaitingPayment, BigDecimal total,
                                 int itemCount, int units, int pickedUnits, String customerName, String pincode,
                                 LocalDate deliveryDate, String slotLabel, boolean sameDay,
                                 LocalDateTime createdAt, LocalDateTime packedAt, AssignmentInfo assignment) {
    }

    public record PickBatch(Long batchId, String batchCode, LocalDate expiryDate, int quantityRemaining, boolean expired) {
    }

    public record PickItem(Long itemId, Long productId, String productName, String imageUrl, String unitLabel,
                           String barcode, int quantity, int pickedQuantity, boolean complete,
                           List<PickBatch> suggestedBatches) {
    }

    public record StoreOrderDetail(StoreOrderCard summary, String pickupCode, OrderDtos.ShippingAddress shippingAddress,
                                   String notes, List<PickItem> items,
                                   List<OrderDtos.StatusHistoryResponse> history, boolean allPicked,
                                   List<AvailablePartner> availablePartners) {
    }

    public record AvailablePartner(Long id, String name, VehicleType vehicleType, int activeDeliveries,
                                   Double distanceKm) {
    }

    public record PickRequest(Long itemId, @Size(max = 32) String barcode, @NotNull Integer quantity) {
    }

    public record ReasonRequest(@NotBlank(message = "Please give a reason") @Size(max = 255) String reason) {
    }

    public record AssignPartnerRequest(@NotNull(message = "Choose a delivery partner") Long partnerId) {
    }

    // ---------------------------------------------------------------- stock

    public record StockItemResponse(Long productId, String productName, String barcode, String categoryName,
                                    int sellable, int lowStockThreshold, boolean lowStock, boolean active,
                                    long batchedUnits, LocalDate nextExpiry, int batchCount,
                                    LocalDateTime updatedAt) {
    }

    public record BatchResponse(Long id, Long productId, String productName, String batchCode, int quantityReceived,
                                int quantityRemaining, LocalDate expiryDate, Long daysToExpiry, boolean expired,
                                BigDecimal unitCost, String poNumber, LocalDateTime receivedAt) {
    }

    public record ReceiveStockRequest(
            @NotNull(message = "Product is required") Long productId,
            @NotNull @Min(value = 1, message = "Quantity must be at least 1") @Max(100000) Integer quantity,
            @Size(max = 40) String batchCode,
            LocalDate expiryDate,
            @DecimalMin("0.0") @Digits(integer = 8, fraction = 2) BigDecimal unitCost,
            @Size(max = 255) String note) {
    }

    public record AdjustStockRequest(
            @NotNull(message = "Product is required") Long productId,
            Long batchId,
            @NotNull(message = "Adjustment type is required") StockMovementType type,
            @NotNull @Min(value = -100000) @Max(100000) Integer quantity,
            @NotBlank(message = "Please give a reason") @Size(max = 255) String reason) {
    }

    public record ThresholdRequest(@NotNull @Min(0) @Max(100000) Integer lowStockThreshold) {
    }

    public record MovementResponse(Long id, Long productId, String productName, String batchCode,
                                   StockMovementType type, int quantity, String reason, String reference,
                                   String userName, LocalDateTime createdAt) {
    }

    public record ReplenishmentSuggestion(Long productId, String productName, String categoryName, int sellable,
                                          int lowStockThreshold, int suggestedQuantity, BigDecimal lastUnitCost) {
    }

    public record ScanResponse(Long productId, String productName, String barcode, int sellable, long batchedUnits,
                               List<BatchResponse> batches) {
    }

    // ---------------------------------------------------------------- suppliers & purchase orders

    public record SupplierRequest(
            @NotBlank(message = "Supplier name is required") @Size(max = 120) String name,
            @Size(max = 120) String contactName,
            @Pattern(regexp = "^$|" + ValidationPatterns.PHONE, message = "Enter a valid 10 digit mobile number") String phone,
            @Email(message = "Enter a valid email") @Size(max = 160) String email,
            @Pattern(regexp = "^$|^[0-9A-Z]{15}$", message = "GSTIN must be 15 characters") String gstin,
            @Size(max = 300) String address,
            boolean active) {
    }

    public record SupplierResponse(Long id, String name, String contactName, String phone, String email,
                                   String gstin, String address, boolean active) {
    }

    public record PurchaseOrderItemRequest(
            @NotNull(message = "Product is required") Long productId,
            @NotNull @Min(value = 1, message = "Quantity must be at least 1") Integer quantity,
            @NotNull @DecimalMin("0.0") @Digits(integer = 8, fraction = 2) BigDecimal unitCost) {
    }

    public record PurchaseOrderRequest(
            @NotNull(message = "Supplier is required") Long supplierId,
            LocalDate expectedDate,
            @Size(max = 500) String notes,
            @NotEmpty(message = "Add at least one product") List<@Valid PurchaseOrderItemRequest> items) {
    }

    public record ReceiveLine(
            @NotNull Long itemId,
            @NotNull @Min(0) Integer receivedQuantity,
            @Size(max = 40) String batchCode,
            LocalDate expiryDate) {
    }

    public record ReceivePurchaseOrderRequest(@NotEmpty List<@Valid ReceiveLine> lines) {
    }

    public record PurchaseOrderItemResponse(Long id, Long productId, String productName, int quantity,
                                            BigDecimal unitCost, int receivedQuantity, BigDecimal lineCost) {
    }

    public record PurchaseOrderResponse(Long id, String poNumber, PurchaseOrderStatus status, Long supplierId,
                                        String supplierName, LocalDate expectedDate, String notes,
                                        BigDecimal totalCost, String createdBy, LocalDateTime createdAt,
                                        LocalDateTime orderedAt, LocalDateTime receivedAt,
                                        List<PurchaseOrderItemResponse> items) {
    }

    // ---------------------------------------------------------------- partners & staff

    public record StorePartnerResponse(Long id, String name, String phone, VehicleType vehicleType,
                                       String vehicleNumber, KycStatus kycStatus, boolean online,
                                       boolean enabled, int activeDeliveries, long deliveredToday,
                                       BigDecimal cashInHand, Double averageRating,
                                       LocalDateTime lastLocationAt) {
    }

    public record StaffMember(Long id, String name, String email, String phone, String role, boolean enabled) {
    }

    public record CashSettlementResponse(Long partnerId, String partnerName, int deliveries, BigDecimal amount) {
    }

    // ---------------------------------------------------------------- reports

    public record DailyStoreStat(LocalDate date, long orders, long delivered, long cancelled, BigDecimal revenue) {
    }

    public record StoreReportResponse(LocalDate from, LocalDate to, long totalOrders, long delivered, long cancelled,
                                      BigDecimal revenue, BigDecimal averageOrderValue, long unitsSold,
                                      Double avgPackMinutes, Double avgDeliveryMinutes, Double onTimePercent,
                                      Map<String, Long> writeOffs, List<AdminDtos.TopProduct> topProducts,
                                      List<DailyStoreStat> daily) {
    }

    public record SosResponse(Long id, Long partnerId, String partnerName, String partnerPhone, String orderNumber,
                              BigDecimal latitude, BigDecimal longitude, String message, boolean resolved,
                              LocalDateTime createdAt, LocalDateTime resolvedAt) {
    }
}
