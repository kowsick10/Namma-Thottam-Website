package com.nammathottam.util;

import com.nammathottam.dto.CatalogDtos.*;
import com.nammathottam.dto.CouponDtos.CouponResponse;
import com.nammathottam.dto.DeliveryDtos.DeliverySlotResponse;
import com.nammathottam.dto.DeliveryDtos.DeliveryZoneResponse;
import com.nammathottam.dto.OrderDtos.*;
import com.nammathottam.dto.PaymentDtos.PaymentResponse;
import com.nammathottam.dto.UserDtos.AddressResponse;
import com.nammathottam.dto.UserDtos.UserResponse;
import com.nammathottam.entity.*;

import java.math.BigDecimal;
import java.util.List;

/** Converts entities into API response records. Kept in one place so every endpoint returns consistent shapes. */
public final class DtoMapper {

    private DtoMapper() {
    }

    public static UserResponse toUser(User u) {
        List<String> roles = u.getRoles().stream().map(r -> r.getName().name()).sorted().toList();
        return new UserResponse(u.getId(), u.getFullName(), u.getEmail(), u.getPhone(), roles, u.isEnabled(),
                u.getCreatedAt());
    }

    public static AddressResponse toAddress(Address a) {
        return new AddressResponse(a.getId(), a.getLabel(), a.getFullName(), a.getPhone(), a.getLine1(), a.getLine2(),
                a.getLandmark(), a.getCity(), a.getDistrict(), a.getState(), a.getPincode(), a.isDefaultAddress());
    }

    public static CategoryResponse toCategory(Category c) {
        return new CategoryResponse(c.getId(), c.getName(), c.getSlug(), c.getDescription(), c.getImageUrl(),
                c.getIcon(), c.getDisplayOrder(), c.isActive());
    }

    public static String unitLabel(BigDecimal unitQuantity, Unit unit) {
        if (unit == null) {
            return "";
        }
        String qty = unitQuantity == null ? "1" : unitQuantity.stripTrailingZeros().toPlainString();
        return qty + " " + unit.getShortLabel();
    }

    public static String primaryImage(Product p) {
        if (p.getImages() != null && !p.getImages().isEmpty()) {
            return p.getImages().get(0).getUrl();
        }
        return null;
    }

    public static ProductResponse toProduct(Product p) {
        Category c = p.getCategory();
        BigDecimal selling = p.getSellingPrice();
        int stock = p.getStockQuantity();
        List<ProductImageResponse> images = p.getImages().stream()
                .map(i -> new ProductImageResponse(i.getId(), i.getUrl(), i.getSortOrder()))
                .toList();
        return new ProductResponse(p.getId(), p.getName(), p.getSlug(), p.getDescription(),
                c.getId(), c.getName(), c.getSlug(), c.getIcon(),
                p.getPrice(), p.getDiscountPrice(), selling, MoneyUtil.discountPercent(p.getPrice(), selling),
                p.getUnitQuantity(), p.getUnit(), unitLabel(p.getUnitQuantity(), p.getUnit()),
                stock, stock > 0 && p.isActive(),
                p.isBestSeller(), p.isTodaysSpecial(), p.isRecommended(), p.isActive(),
                primaryImage(p), images, p.getSoldCount(), p.getCreatedAt(), p.getBarcode());
    }

    public static SuggestionResponse toSuggestion(Product p) {
        return new SuggestionResponse(p.getId(), p.getName(), p.getSlug(), p.getCategory().getName(),
                p.getCategory().getIcon(), primaryImage(p), p.getSellingPrice(),
                unitLabel(p.getUnitQuantity(), p.getUnit()));
    }

    public static BannerResponse toBanner(Banner b) {
        return new BannerResponse(b.getId(), b.getTitle(), b.getSubtitle(), b.getImageUrl(), b.getLinkUrl(),
                b.getBgColor(), b.getDisplayOrder(), b.isActive());
    }

    public static InventoryResponse toInventory(Inventory i) {
        Product p = i.getProduct();
        return new InventoryResponse(p.getId(), p.getName(), p.getSlug(), p.getCategory().getName(), i.getQuantity(),
                i.getLowStockThreshold(), i.isLowStock(), p.isActive(), i.getUpdatedAt());
    }

    public static CouponResponse toCoupon(Coupon c) {
        return new CouponResponse(c.getId(), c.getCode(), c.getDescription(), c.getDiscountType(),
                c.getDiscountValue(), c.getMinOrderAmount(), c.getMaxDiscount(), c.getValidFrom(), c.getValidTo(),
                c.getUsageLimit(), c.getUsedCount(), c.isActive());
    }

    public static DeliveryZoneResponse toZone(DeliveryZone z) {
        return new DeliveryZoneResponse(z.getId(), z.getPincode(), z.getAreaName(), z.getDistrict(), z.isServiceable(),
                z.isSameDayAvailable(), z.getSameDayCutoff(), z.getDeliveryCharge(), z.getFreeDeliveryAbove(),
                z.getMinOrderAmount(), z.getStore() == null ? null : z.getStore().getId(),
                z.getStore() == null ? null : z.getStore().getName());
    }

    public static DeliverySlotResponse toSlot(DeliverySlot s) {
        return new DeliverySlotResponse(s.getId(), s.getLabel(), s.getStartTime(), s.getEndTime(), s.getMaxOrders(),
                s.isActive());
    }

    public static boolean isCancellable(Order o) {
        return o.getStatus() == OrderStatus.PLACED || o.getStatus() == OrderStatus.CONFIRMED;
    }

    public static boolean isPaymentRetryAllowed(Order o) {
        return o.getPaymentMethod() == PaymentMethod.RAZORPAY
                && o.getStatus() == OrderStatus.PLACED
                && (o.getPaymentStatus() == PaymentStatus.PENDING || o.getPaymentStatus() == PaymentStatus.FAILED);
    }

    public static OrderResponse toOrder(Order o) {
        ShippingAddress address = new ShippingAddress(o.getShipName(), o.getShipPhone(), o.getShipLine1(),
                o.getShipLine2(), o.getShipLandmark(), o.getShipCity(), o.getShipDistrict(), o.getShipState(),
                o.getShipPincode());
        List<OrderItemResponse> items = o.getItems().stream()
                .map(i -> new OrderItemResponse(
                        i.getProduct() == null ? null : i.getProduct().getId(),
                        i.getProductName(),
                        i.getProduct() == null ? null : i.getProduct().getSlug(),
                        i.getImageUrl(), i.getUnitLabel(), i.getUnitPrice(), i.getQuantity(), i.getLineTotal()))
                .toList();
        List<StatusHistoryResponse> history = o.getStatusHistory().stream()
                .map(h -> new StatusHistoryResponse(h.getStatus(), h.getNote(), h.getChangedAt()))
                .toList();
        return new OrderResponse(o.getId(), o.getOrderNumber(), o.getStatus(), o.getPaymentMethod(),
                o.getPaymentStatus(), o.getSubtotal(), o.getDiscount(), o.getDeliveryCharge(), o.getTotal(),
                o.getCouponCode(), address, o.getDeliveryDate(), o.getSlotLabel(), o.isSameDay(), o.getNotes(),
                o.getCancelReason(), items, history, isCancellable(o), isPaymentRetryAllowed(o),
                o.getUser().getFullName(), o.getUser().getEmail(), o.getCreatedAt(),
                o.getStore() == null ? null : o.getStore().getName());
    }

    public static OrderSummaryResponse toOrderSummary(Order o) {
        int itemCount = o.getItems().stream().mapToInt(OrderItem::getQuantity).sum();
        String first = o.getItems().isEmpty() ? null : o.getItems().get(0).getProductName();
        return new OrderSummaryResponse(o.getId(), o.getOrderNumber(), o.getStatus(), o.getPaymentMethod(),
                o.getPaymentStatus(), o.getTotal(), itemCount, first, o.getDeliveryDate(), o.getSlotLabel(),
                o.getShipName(), o.getShipPincode(), o.getCreatedAt());
    }

    public static PaymentResponse toPayment(Payment p) {
        Order o = p.getOrder();
        return new PaymentResponse(p.getId(), o.getOrderNumber(), p.getMethod(), p.getStatus(), p.getAmount(),
                p.getCurrency(), p.getRazorpayOrderId(), p.getRazorpayPaymentId(), p.getFailureReason(),
                o.getShipName(), p.getCreatedAt(), p.getUpdatedAt());
    }
}
