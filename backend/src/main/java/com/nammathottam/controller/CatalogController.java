package com.nammathottam.controller;

import com.nammathottam.dto.CatalogDtos.*;
import com.nammathottam.dto.CommonDtos.PageResponse;
import com.nammathottam.dto.CouponDtos.CouponResponse;
import com.nammathottam.service.BannerService;
import com.nammathottam.service.CategoryService;
import com.nammathottam.service.CouponService;
import com.nammathottam.service.ProductService;
import com.nammathottam.service.ProductSpecifications;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

/** Public storefront endpoints - no login needed. */
@RestController
@RequestMapping("/api")
public class CatalogController {

    private final ProductService productService;
    private final CategoryService categoryService;
    private final BannerService bannerService;
    private final CouponService couponService;

    public CatalogController(ProductService productService, CategoryService categoryService,
                             BannerService bannerService, CouponService couponService) {
        this.productService = productService;
        this.categoryService = categoryService;
        this.bannerService = bannerService;
        this.couponService = couponService;
    }

    @GetMapping("/health")
    public Map<String, String> health() {
        return Map.of("status", "UP", "service", "namma-thottam");
    }

    @GetMapping("/home")
    public HomeResponse home() {
        return productService.home();
    }

    @GetMapping("/categories")
    public List<CategoryResponse> categories() {
        return categoryService.listActive();
    }

    @GetMapping("/categories/{slug}")
    public CategoryResponse category(@PathVariable String slug) {
        return categoryService.getBySlug(slug);
    }

    @GetMapping("/banners")
    public List<BannerResponse> banners() {
        return bannerService.listActive();
    }

    @GetMapping("/coupons")
    public List<CouponResponse> coupons() {
        return couponService.listPublic();
    }

    /**
     * Product listing / search. Example: /api/products?q=oil&category=natural-oils&minPrice=100&sort=price_asc
     * sort = popular | price_asc | price_desc | newest | name
     */
    @GetMapping("/products")
    public PageResponse<ProductResponse> products(@RequestParam(required = false) String q,
                                                  @RequestParam(required = false) String category,
                                                  @RequestParam(required = false) BigDecimal minPrice,
                                                  @RequestParam(required = false) BigDecimal maxPrice,
                                                  @RequestParam(defaultValue = "false") boolean inStock,
                                                  @RequestParam(defaultValue = "popular") String sort,
                                                  @RequestParam(defaultValue = "0") int page,
                                                  @RequestParam(defaultValue = "20") int size) {
        var filter = new ProductSpecifications.Filter(q, category, minPrice, maxPrice, inStock, false, sort);
        return productService.search(filter, page, size);
    }

    @GetMapping("/products/suggest")
    public List<SuggestionResponse> suggest(@RequestParam String q) {
        return productService.suggest(q);
    }

    @GetMapping("/products/{slug}")
    public ProductResponse product(@PathVariable String slug) {
        return productService.getBySlug(slug);
    }

    @GetMapping("/products/{slug}/related")
    public List<ProductResponse> related(@PathVariable String slug) {
        return productService.related(slug);
    }
}
