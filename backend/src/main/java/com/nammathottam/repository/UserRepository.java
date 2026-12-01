package com.nammathottam.repository;

import com.nammathottam.entity.RoleName;
import com.nammathottam.entity.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCase(String email);

    @Query(value = """
            SELECT DISTINCT u FROM User u JOIN u.roles r
            WHERE r.name = :role
              AND (:q = '' OR LOWER(u.fullName) LIKE LOWER(CONCAT('%', :q, '%'))
                   OR LOWER(u.email) LIKE LOWER(CONCAT('%', :q, '%'))
                   OR u.phone LIKE CONCAT('%', :q, '%'))
            """,
            countQuery = """
            SELECT COUNT(DISTINCT u) FROM User u JOIN u.roles r
            WHERE r.name = :role
              AND (:q = '' OR LOWER(u.fullName) LIKE LOWER(CONCAT('%', :q, '%'))
                   OR LOWER(u.email) LIKE LOWER(CONCAT('%', :q, '%'))
                   OR u.phone LIKE CONCAT('%', :q, '%'))
            """)
    Page<User> searchByRole(@Param("role") RoleName role, @Param("q") String q, Pageable pageable);

    @Query("SELECT COUNT(DISTINCT u) FROM User u JOIN u.roles r WHERE r.name = :role")
    long countByRole(@Param("role") RoleName role);

    @Query("""
            SELECT DISTINCT u FROM User u JOIN u.roles r
            WHERE r.name = :role AND (:storeId IS NULL OR u.store.id = :storeId)
            ORDER BY u.fullName ASC
            """)
    java.util.List<User> findByRoleAndStore(@Param("role") RoleName role, @Param("storeId") Long storeId);
}
