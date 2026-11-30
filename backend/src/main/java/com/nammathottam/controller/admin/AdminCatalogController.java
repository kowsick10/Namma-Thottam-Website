package com.nammathottam.controller.admin;

import com.nammathottam.dto.CatalogDtos.*;
import com.nammathottam.dto.CommonDtos.PageResponse;
import com.nammathottam.dto.CommonDtos.UploadResponse;
import com.nammathottam.service.*;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.util.List;

/** Admin management of products, images, categories, banners and inventory. */
@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasAuthority('ROLE_ADMIN')")
public class AdminCatalogController {

    private final ProductService productService;
    private final CategoryService categoryService;
    private final BannerService bannerService;
    private final InventoryService inventoryService;
    private final FileStorageService fileStorageService;

    public AdminCatalogController(ProductService productService, CategoryService categoryService,
                                  BannerService bannerService, InventoryService inventoryService,
                                  FileStorageService fileStorageService) {
        this.productService = productService;
        this.categoryService = categoryService;
        this.bannerService = bannerService;
        this.inventoryService = inventoryService;
        this.fileStorageService = fileStorageService;
    }

    // ---------------------------------------------------------------- products

    @GetMapping("/products")
    public PageResponse<ProductResponse> products(@RequestParam(required = false) String q,
                                                  @RequestParam(required = false) String category,
                                                  @RequestParam(required = false) BigDecimal minPrice,
                                                  @RequestParam(required = false) BigDecimal maxPrice,
                                                  @RequestParam(defaultValue = "newest") String sort,
                                                  @RequestParam(defaultValue = "0") int page,
                                                  @RequestParam(defaultValue = "20") int size) {
        var filter = new ProductSpecifications.Filter(q, category, minPrice, maxPrice, false, true, sort);
        return productService.search(filter, page, size);
    }

    @GetMapping("/products/{id}")
    public ProductResponse product(@PathVariable Long id) {
        return productService.getById(id);
    }

    @PostMapping("/products")
    @ResponseStatus(HttpStatus.CREATED)
    public ProductResponse createProduct(@Valid @RequestBody ProductRequest req) {
        return productService.create(req);
    }

    @PutMapping("/products/{id}")
    public ProductResponse updateProduct(@PathVariable Long id, @Valid @RequestBody ProductRequest req) {
        return productService.update(id, req);
    }

    @DeleteMapping("/products/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteProduct(@PathVariable Long id) {
        productService.delete(id);
    }

    @PostMapping(value = "/products/{id}/images", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ProductResponse uploadImage(@PathVariable Long id, @RequestParam("file") MultipartFile file) {
        return productService.addImage(id, file);
    }

    @DeleteMapping("/products/{id}/images/{imageId}")
    public ProductResponse deleteImage(@PathVariable Long id, @PathVariable Long imageId) {
        return productService.removeImage(id, imageId);
    }

    @PutMapping("/products/{id}/images/{imageId}/primary")
    public ProductResponse primaryImage(@PathVariable Long id, @PathVariable Long imageId) {
        return productService.makePrimaryImage(id, imageId);
    }

    // ---------------------------------------------------------------- categories

    @GetMapping("/categories")
    public List<CategoryResponse> categories() {
        return categoryService.listAll();
    }

    @PostMapping("/categories")
    @ResponseStatus(HttpStatus.CREATED)
    public CategoryResponse createCategory(@Valid @RequestBody CategoryRequest req) {
        return categoryService.create(req);
    }

    @PutMapping("/categories/{id}")
    public CategoryResponse updateCategory(@PathVariable Long id, @Valid @RequestBody CategoryRequest req) {
        return categoryService.update(id, req);
    }

    @DeleteMapping("/categories/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteCategory(@PathVariable Long id) {
        categoryService.delete(id);
    }

    // ---------------------------------------------------------------- banners

    @GetMapping("/banners")
    public List<BannerResponse> banners() {
        return bannerService.listAll();
    }

    @PostMapping("/banners")
    @ResponseStatus(HttpStatus.CREATED)
    public BannerResponse createBanner(@Valid @RequestBody BannerRequest req) {
        return bannerService.create(req);
    }

    @PutMapping("/banners/{id}")
    public BannerResponse updateBanner(@PathVariable Long id, @Valid @RequestBody BannerRequest req) {
        return bannerService.update(id, req);
    }

    @DeleteMapping("/banners/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteBanner(@PathVariable Long id) {
        bannerService.delete(id);
    }

    // ---------------------------------------------------------------- inventory

    @GetMapping("/inventory")
    public PageResponse<InventoryResponse> inventory(@RequestParam(required = false) String q,
                                                     @RequestParam(defaultValue = "false") boolean lowOnly,
                                                     @RequestParam(defaultValue = "0") int page,
                                                     @RequestParam(defaultValue = "25") int size) {
        return inventoryService.search(q, lowOnly, page, size);
    }

    @PutMapping("/inventory/{productId}")
    public InventoryResponse updateInventory(@PathVariable Long productId, @Valid @RequestBody InventoryUpdateRequest req) {
        return inventoryService.update(productId, req);
    }

    // ---------------------------------------------------------------- generic image upload (banners, categories)

    @PostMapping(value = "/uploads", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public UploadResponse upload(@RequestParam("file") MultipartFile file,
                                 @RequestParam(defaultValue = "misc") String folder) {
        String safeFolder = List.of("banners", "categories", "misc").contains(folder) ? folder : "misc";
        return new UploadResponse(fileStorageService.storeImage(file, safeFolder));
    }
}
