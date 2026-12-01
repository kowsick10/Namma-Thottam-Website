package com.nammathottam.repository;

import com.nammathottam.entity.PurchaseOrder;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface PurchaseOrderRepository extends JpaRepository<PurchaseOrder, Long> {

    Page<PurchaseOrder> findByStoreIdOrderByCreatedAtDesc(Long storeId, Pageable pageable);

    Optional<PurchaseOrder> findByIdAndStoreId(Long id, Long storeId);

    boolean existsByPoNumber(String poNumber);
}
