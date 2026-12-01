package com.nammathottam.repository;

import com.nammathottam.entity.Product;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ProductRepository extends JpaRepository<Product, Long>, JpaSpecificationExecutor<Product> {

    @EntityGraph(attributePaths = {"category", "inventory"})
    Optional<Product> findBySlugAndActiveTrue(String slug);

    @EntityGraph(attributePaths = {"category", "inventory"})
    Optional<Product> findWithDetailsById(Long id);

    boolean existsBySlug(String slug);

    boolean existsByCategoryId(Long categoryId);

    long countByActiveTrue();

    @EntityGraph(attributePaths = {"category", "inventory"})
    List<Product> findTop12ByActiveTrueAndBestSellerTrueOrderBySoldCountDescIdAsc();

    @EntityGraph(attributePaths = {"category", "inventory"})
    List<Product> findTop12ByActiveTrueAndTodaysSpecialTrueOrderByIdAsc();

    @EntityGraph(attributePaths = {"category", "inventory"})
    List<Product> findTop12ByActiveTrueAndRecommendedTrueOrderByIdAsc();

    @EntityGraph(attributePaths = {"category", "inventory"})
    List<Product> findTop12ByActiveTrueOrderByCreatedAtDesc();

    @EntityGraph(attributePaths = {"category", "inventory"})
    List<Product> findTop8ByActiveTrueAndCategoryIdAndIdNotOrderBySoldCountDesc(Long categoryId, Long id);

    @EntityGraph(attributePaths = {"category"})
    @Query("""
            SELECT p FROM Product p
            WHERE p.active = true
              AND (LOWER(p.name) LIKE LOWER(CONCAT('%', :q, '%'))
                   OR LOWER(p.category.name) LIKE LOWER(CONCAT('%', :q, '%')))
            ORDER BY p.soldCount DESC
            """)
    List<Product> suggest(@Param("q") String q, Pageable pageable);

    @Override
    @EntityGraph(attributePaths = {"category", "inventory"})
    Page<Product> findAll(Specification<Product> spec, Pageable pageable);

    java.util.Optional<Product> findByBarcode(String barcode);

    boolean existsByBarcodeAndIdNot(String barcode, Long id);

    boolean existsByBarcode(String barcode);
}
