package com.nammathottam.service;

import com.nammathottam.entity.Category;
import com.nammathottam.entity.Inventory;
import com.nammathottam.entity.Product;
import jakarta.persistence.criteria.*;
import org.springframework.data.jpa.domain.Specification;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/** Builds the dynamic WHERE / ORDER BY clause for product search and filtering. */
public final class ProductSpecifications {

    private ProductSpecifications() {
    }

    public record Filter(String q, String category, BigDecimal minPrice, BigDecimal maxPrice, boolean inStockOnly,
                         boolean includeInactive, String sort) {
    }

    public static Specification<Product> of(Filter f) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            Join<Product, Category> category = root.join("category", JoinType.INNER);
            Expression<BigDecimal> sellingPrice = cb.coalesce(root.get("discountPrice"), root.get("price"));

            if (!f.includeInactive()) {
                predicates.add(cb.isTrue(root.get("active")));
                predicates.add(cb.isTrue(category.get("active")));
            }
            if (f.q() != null && !f.q().isBlank()) {
                String like = "%" + f.q().trim().toLowerCase(Locale.ROOT) + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("name")), like),
                        cb.like(cb.lower(root.get("description")), like),
                        cb.like(cb.lower(category.get("name")), like)));
            }
            if (f.category() != null && !f.category().isBlank()) {
                predicates.add(cb.equal(category.get("slug"), f.category()));
            }
            if (f.minPrice() != null) {
                predicates.add(cb.greaterThanOrEqualTo(sellingPrice, f.minPrice()));
            }
            if (f.maxPrice() != null) {
                predicates.add(cb.lessThanOrEqualTo(sellingPrice, f.maxPrice()));
            }
            if (f.inStockOnly()) {
                Join<Product, Inventory> inventory = root.join("inventory", JoinType.INNER);
                predicates.add(cb.greaterThan(inventory.get("quantity"), 0));
            }

            // Only order the data query, never the count query.
            if (query != null && !Long.class.equals(query.getResultType()) && !long.class.equals(query.getResultType())) {
                String sort = f.sort() == null ? "popular" : f.sort();
                switch (sort) {
                    case "price_asc" -> query.orderBy(cb.asc(sellingPrice), cb.asc(root.get("id")));
                    case "price_desc" -> query.orderBy(cb.desc(sellingPrice), cb.asc(root.get("id")));
                    case "newest" -> query.orderBy(cb.desc(root.get("createdAt")), cb.desc(root.get("id")));
                    case "name" -> query.orderBy(cb.asc(root.get("name")));
                    default -> query.orderBy(cb.desc(root.get("soldCount")), cb.asc(root.get("id")));
                }
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }
}
