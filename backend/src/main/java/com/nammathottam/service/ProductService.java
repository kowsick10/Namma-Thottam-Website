package com.nammathottam.service;

import com.nammathottam.dto.CatalogDtos.*;
import com.nammathottam.dto.CommonDtos.PageResponse;
import com.nammathottam.entity.Category;
import com.nammathottam.entity.Inventory;
import com.nammathottam.entity.Product;
import com.nammathottam.entity.ProductImage;
import com.nammathottam.exception.BadRequestException;
import com.nammathottam.exception.ConflictException;
import com.nammathottam.exception.ResourceNotFoundException;
import com.nammathottam.repository.ProductImageRepository;
import com.nammathottam.repository.ProductRepository;
import com.nammathottam.util.DtoMapper;
import com.nammathottam.util.SlugUtil;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@Service
public class ProductService {

    private static final int MAX_IMAGES = 6;

    private final ProductRepository productRepository;
    private final ProductImageRepository imageRepository;
    private final CategoryService categoryService;
    private final BannerService bannerService;
    private final FileStorageService fileStorageService;

    public ProductService(ProductRepository productRepository, ProductImageRepository imageRepository,
                          CategoryService categoryService, BannerService bannerService,
                          FileStorageService fileStorageService) {
        this.productRepository = productRepository;
        this.imageRepository = imageRepository;
        this.categoryService = categoryService;
        this.bannerService = bannerService;
        this.fileStorageService = fileStorageService;
    }

    // ---------------------------------------------------------------- storefront

    @Transactional(readOnly = true)
    public HomeResponse home() {
        return new HomeResponse(
                bannerService.listActive(),
                categoryService.listActive(),
                map(productRepository.findTop12ByActiveTrueAndBestSellerTrueOrderBySoldCountDescIdAsc()),
                map(productRepository.findTop12ByActiveTrueAndTodaysSpecialTrueOrderByIdAsc()),
                map(productRepository.findTop12ByActiveTrueAndRecommendedTrueOrderByIdAsc()),
                map(productRepository.findTop12ByActiveTrueOrderByCreatedAtDesc()));
    }

    @Transactional(readOnly = true)
    public PageResponse<ProductResponse> search(ProductSpecifications.Filter filter, int page, int size) {
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 60));
        var result = productRepository.findAll(ProductSpecifications.of(filter), pageable);
        return PageResponse.of(result, DtoMapper::toProduct);
    }

    @Transactional(readOnly = true)
    public ProductResponse getBySlug(String slug) {
        return productRepository.findBySlugAndActiveTrue(slug).map(DtoMapper::toProduct)
                .orElseThrow(() -> ResourceNotFoundException.of("Product", slug));
    }

    @Transactional(readOnly = true)
    public List<ProductResponse> related(String slug) {
        Product p = productRepository.findBySlugAndActiveTrue(slug)
                .orElseThrow(() -> ResourceNotFoundException.of("Product", slug));
        return map(productRepository.findTop8ByActiveTrueAndCategoryIdAndIdNotOrderBySoldCountDesc(
                p.getCategory().getId(), p.getId()));
    }

    @Transactional(readOnly = true)
    public List<SuggestionResponse> suggest(String q) {
        if (q == null || q.trim().length() < 2) {
            return List.of();
        }
        return productRepository.suggest(q.trim(), PageRequest.of(0, 8)).stream()
                .map(DtoMapper::toSuggestion).toList();
    }

    // ---------------------------------------------------------------- admin

    @Transactional(readOnly = true)
    public ProductResponse getById(Long id) {
        return DtoMapper.toProduct(require(id));
    }

    @Transactional
    public ProductResponse create(ProductRequest req) {
        validatePrices(req);
        Product p = new Product();
        p.setSlug(SlugUtil.uniqueSlug(req.name(), productRepository::existsBySlug));
        apply(p, req);
        Inventory inventory = new Inventory();
        inventory.setProduct(p);
        inventory.setQuantity(req.stockQuantity());
        inventory.setLowStockThreshold(req.lowStockThreshold() == null ? 10 : req.lowStockThreshold());
        p.setInventory(inventory);
        return DtoMapper.toProduct(productRepository.save(p));
    }

    @Transactional
    public ProductResponse update(Long id, ProductRequest req) {
        validatePrices(req);
        Product p = require(id);
        apply(p, req);
        Inventory inventory = p.getInventory();
        if (inventory == null) {
            inventory = new Inventory();
            inventory.setProduct(p);
            p.setInventory(inventory);
        }
        inventory.setQuantity(req.stockQuantity());
        if (req.lowStockThreshold() != null) {
            inventory.setLowStockThreshold(req.lowStockThreshold());
        }
        return DtoMapper.toProduct(p);
    }

    /**
     * Products that were ordered before are soft-deleted (deactivated) so order history stays intact;
     * products that were never sold are removed completely.
     */
    @Transactional
    public void delete(Long id) {
        Product p = require(id);
        if (p.getSoldCount() > 0) {
            p.setActive(false);
            return;
        }
        p.getImages().forEach(img -> fileStorageService.deleteByUrl(img.getUrl()));
        productRepository.delete(p);
    }

    @Transactional
    public ProductResponse addImage(Long productId, MultipartFile file) {
        Product p = require(productId);
        if (p.getImages().size() >= MAX_IMAGES) {
            throw new BadRequestException("A product can have at most " + MAX_IMAGES + " images");
        }
        String url = fileStorageService.storeImage(file, "products");
        ProductImage image = new ProductImage();
        image.setProduct(p);
        image.setUrl(url);
        image.setSortOrder(p.getImages().size());
        p.getImages().add(image);
        productRepository.flush();
        return DtoMapper.toProduct(p);
    }

    @Transactional
    public ProductResponse removeImage(Long productId, Long imageId) {
        Product p = require(productId);
        ProductImage image = imageRepository.findByIdAndProductId(imageId, productId)
                .orElseThrow(() -> ResourceNotFoundException.of("Image", imageId));
        p.getImages().remove(image);
        fileStorageService.deleteByUrl(image.getUrl());
        for (int i = 0; i < p.getImages().size(); i++) {
            p.getImages().get(i).setSortOrder(i);
        }
        return DtoMapper.toProduct(p);
    }

    @Transactional
    public ProductResponse makePrimaryImage(Long productId, Long imageId) {
        Product p = require(productId);
        ProductImage image = imageRepository.findByIdAndProductId(imageId, productId)
                .orElseThrow(() -> ResourceNotFoundException.of("Image", imageId));
        p.getImages().remove(image);
        p.getImages().add(0, image);
        for (int i = 0; i < p.getImages().size(); i++) {
            p.getImages().get(i).setSortOrder(i);
        }
        return DtoMapper.toProduct(p);
    }

    private Product require(Long id) {
        return productRepository.findWithDetailsById(id).orElseThrow(() -> ResourceNotFoundException.of("Product", id));
    }

    private void apply(Product p, ProductRequest req) {
        Category category = categoryService.require(req.categoryId());
        p.setName(req.name().trim());
        p.setDescription(req.description());
        p.setCategory(category);
        p.setPrice(req.price());
        p.setDiscountPrice(req.discountPrice());
        p.setUnitQuantity(req.unitQuantity());
        p.setUnit(req.unit());
        p.setBestSeller(req.bestSeller());
        p.setTodaysSpecial(req.todaysSpecial());
        p.setRecommended(req.recommended());
        p.setActive(req.active() == null || req.active());
        // null = field not sent (keep the current barcode); "" = remove it
        if (req.barcode() != null) {
            String barcode = req.barcode().isBlank() ? null : req.barcode().trim();
            if (barcode != null && (p.getId() == null ? productRepository.existsByBarcode(barcode)
                    : productRepository.existsByBarcodeAndIdNot(barcode, p.getId()))) {
                throw new ConflictException("Barcode " + barcode + " is already used by another product");
            }
            p.setBarcode(barcode);
        }
    }

    private static void validatePrices(ProductRequest req) {
        if (req.discountPrice() != null && req.discountPrice().compareTo(req.price()) >= 0) {
            throw new BadRequestException("Discount price must be lower than the regular price");
        }
    }

    private static List<ProductResponse> map(List<Product> products) {
        return products.stream().map(DtoMapper::toProduct).toList();
    }
}
