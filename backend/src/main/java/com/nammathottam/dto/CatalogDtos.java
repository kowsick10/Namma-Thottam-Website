package com.nammathottam.dto;

import com.nammathottam.entity.Unit;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public final class CatalogDtos {

    private CatalogDtos() {
    }

    public record CategoryRequest(
            @NotBlank(message = "Category name is required") @Size(max = 80) String name,
            @Size(max = 500) String description,
            @Size(max = 500) String imageUrl,
            @Size(max = 16) String icon,
            @Min(0) int displayOrder,
            Boolean active) {
    }

    public record CategoryResponse(Long id, String name, String slug, String description, String imageUrl,
                                   String icon, int displayOrder, boolean active) {
    }

    public record ProductRequest(
            @NotBlank(message = "Product name is required") @Size(max = 150) String name,
            @Size(max = 5000) String description,
            @NotNull(message = "Category is required") Long categoryId,
            @NotNull(message = "Price is required") @DecimalMin(value = "0.0", message = "Price cannot be negative")
            @Digits(integer = 8, fraction = 2) BigDecimal price,
            @DecimalMin(value = "0.0", message = "Discount price cannot be negative")
            @Digits(integer = 8, fraction = 2) BigDecimal discountPrice,
            @NotNull(message = "Unit quantity is required") @DecimalMin(value = "0.01") BigDecimal unitQuantity,
            @NotNull(message = "Unit is required") Unit unit,
            @NotNull(message = "Stock quantity is required") @Min(value = 0, message = "Stock cannot be negative") Integer stockQuantity,
            @Min(0) Integer lowStockThreshold,
            boolean bestSeller,
            boolean todaysSpecial,
            boolean recommended,
            Boolean active,
            @Pattern(regexp = "^$|^[0-9A-Za-z-]{4,32}$", message = "Barcode must be 4-32 letters or digits") String barcode) {
    }

    public record ProductImageResponse(Long id, String url, int sortOrder) {
    }

    public record ProductResponse(Long id, String name, String slug, String description,
                                  Long categoryId, String categoryName, String categorySlug, String categoryIcon,
                                  BigDecimal price, BigDecimal discountPrice, BigDecimal sellingPrice, int discountPercent,
                                  BigDecimal unitQuantity, Unit unit, String unitLabel,
                                  int stockQuantity, boolean inStock,
                                  boolean bestSeller, boolean todaysSpecial, boolean recommended, boolean active,
                                  String imageUrl, List<ProductImageResponse> images, int soldCount,
                                  LocalDateTime createdAt, String barcode) {
    }

    public record SuggestionResponse(Long id, String name, String slug, String categoryName, String categoryIcon,
                                     String imageUrl, BigDecimal sellingPrice, String unitLabel) {
    }

    public record BannerRequest(
            @NotBlank(message = "Title is required") @Size(max = 120) String title,
            @Size(max = 255) String subtitle,
            @Size(max = 500) String imageUrl,
            @Size(max = 300) String linkUrl,
            @Pattern(regexp = "^#[0-9a-fA-F]{6}$", message = "Background colour must be a hex colour like #2e7d32") String bgColor,
            @Min(0) int displayOrder,
            Boolean active) {
    }

    public record BannerResponse(Long id, String title, String subtitle, String imageUrl, String linkUrl,
                                 String bgColor, int displayOrder, boolean active) {
    }

    public record HomeResponse(List<BannerResponse> banners,
                               List<CategoryResponse> categories,
                               List<ProductResponse> bestSellers,
                               List<ProductResponse> todaysSpecials,
                               List<ProductResponse> recommended,
                               List<ProductResponse> recentlyAdded) {
    }

    public record InventoryResponse(Long productId, String productName, String productSlug, String categoryName,
                                    int quantity, int lowStockThreshold, boolean lowStock, boolean active,
                                    LocalDateTime updatedAt) {
    }

    public record InventoryUpdateRequest(
            @NotNull @Min(value = 0, message = "Stock cannot be negative") Integer quantity,
            @NotNull @Min(0) Integer lowStockThreshold) {
    }
}
