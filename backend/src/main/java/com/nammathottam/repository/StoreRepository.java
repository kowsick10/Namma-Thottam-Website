package com.nammathottam.repository;

import com.nammathottam.entity.Store;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface StoreRepository extends JpaRepository<Store, Long> {

    boolean existsByCodeIgnoreCase(String code);

    List<Store> findAllByOrderByNameAsc();
}
