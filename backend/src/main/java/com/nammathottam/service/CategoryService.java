package com.nammathottam.service;

import com.nammathottam.dto.CatalogDtos.CategoryRequest;
import com.nammathottam.dto.CatalogDtos.CategoryResponse;
import com.nammathottam.entity.Category;
import com.nammathottam.exception.BadRequestException;
import com.nammathottam.exception.ConflictException;
import com.nammathottam.exception.ResourceNotFoundException;
import com.nammathottam.repository.CategoryRepository;
import com.nammathottam.repository.ProductRepository;
import com.nammathottam.util.DtoMapper;
import com.nammathottam.util.SlugUtil;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class CategoryService {

    private final CategoryRepository categoryRepository;
    private final ProductRepository productRepository;

    public CategoryService(CategoryRepository categoryRepository, ProductRepository productRepository) {
        this.categoryRepository = categoryRepository;
        this.productRepository = productRepository;
    }

    @Transactional(readOnly = true)
    public List<CategoryResponse> listActive() {
        return categoryRepository.findByActiveTrueOrderByDisplayOrderAscNameAsc().stream()
                .map(DtoMapper::toCategory).toList();
    }

    @Transactional(readOnly = true)
    public List<CategoryResponse> listAll() {
        return categoryRepository.findAllByOrderByDisplayOrderAscNameAsc().stream()
                .map(DtoMapper::toCategory).toList();
    }

    @Transactional(readOnly = true)
    public CategoryResponse getBySlug(String slug) {
        return categoryRepository.findBySlug(slug).filter(Category::isActive).map(DtoMapper::toCategory)
                .orElseThrow(() -> ResourceNotFoundException.of("Category", slug));
    }

    public Category require(Long id) {
        return categoryRepository.findById(id).orElseThrow(() -> ResourceNotFoundException.of("Category", id));
    }

    @Transactional
    public CategoryResponse create(CategoryRequest req) {
        if (categoryRepository.existsByNameIgnoreCase(req.name().trim())) {
            throw new ConflictException("A category with this name already exists");
        }
        Category c = new Category();
        c.setSlug(SlugUtil.uniqueSlug(req.name(), categoryRepository::existsBySlug));
        apply(c, req);
        return DtoMapper.toCategory(categoryRepository.save(c));
    }

    @Transactional
    public CategoryResponse update(Long id, CategoryRequest req) {
        Category c = require(id);
        if (!c.getName().equalsIgnoreCase(req.name().trim()) && categoryRepository.existsByNameIgnoreCase(req.name().trim())) {
            throw new ConflictException("A category with this name already exists");
        }
        apply(c, req);
        return DtoMapper.toCategory(c);
    }

    @Transactional
    public void delete(Long id) {
        Category c = require(id);
        if (productRepository.existsByCategoryId(id)) {
            throw new BadRequestException("This category still has products. Move or delete them first, "
                    + "or mark the category inactive.");
        }
        categoryRepository.delete(c);
    }

    private static void apply(Category c, CategoryRequest req) {
        c.setName(req.name().trim());
        c.setDescription(req.description());
        c.setImageUrl(req.imageUrl() == null || req.imageUrl().isBlank() ? null : req.imageUrl().trim());
        c.setIcon(req.icon());
        c.setDisplayOrder(req.displayOrder());
        c.setActive(req.active() == null || req.active());
    }
}
