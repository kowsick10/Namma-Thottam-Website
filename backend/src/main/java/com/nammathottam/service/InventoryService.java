package com.nammathottam.service;

import com.nammathottam.dto.CatalogDtos.InventoryResponse;
import com.nammathottam.dto.CatalogDtos.InventoryUpdateRequest;
import com.nammathottam.dto.CommonDtos.PageResponse;
import com.nammathottam.entity.Inventory;
import com.nammathottam.entity.Product;
import com.nammathottam.exception.BadRequestException;
import com.nammathottam.exception.ResourceNotFoundException;
import com.nammathottam.repository.InventoryRepository;
import com.nammathottam.util.DtoMapper;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class InventoryService {

    private final InventoryRepository inventoryRepository;

    public InventoryService(InventoryRepository inventoryRepository) {
        this.inventoryRepository = inventoryRepository;
    }

    @Transactional(readOnly = true)
    public PageResponse<InventoryResponse> search(String q, boolean lowOnly, int page, int size) {
        var pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100));
        return PageResponse.of(inventoryRepository.search(q == null ? "" : q.trim(), lowOnly, pageable),
                DtoMapper::toInventory);
    }

    @Transactional
    public InventoryResponse update(Long productId, InventoryUpdateRequest req) {
        Inventory inventory = inventoryRepository.lockByProductId(productId)
                .orElseThrow(() -> ResourceNotFoundException.of("Inventory for product", productId));
        inventory.setQuantity(req.quantity());
        inventory.setLowStockThreshold(req.lowStockThreshold());
        return DtoMapper.toInventory(inventory);
    }

    /**
     * Atomically takes stock for an order line. Must run inside the order transaction so that a failure
     * on any line rolls back every reservation.
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public void reserve(Product product, int quantity) {
        int updated = inventoryRepository.decrementIfAvailable(product.getId(), quantity);
        if (updated == 0) {
            int left = inventoryRepository.findQuantityByProductId(product.getId()).orElse(0);
            if (left == 0) {
                throw new BadRequestException(product.getName() + " just went out of stock");
            }
            throw new BadRequestException("Only " + left + " left of " + product.getName());
        }
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void release(Long productId, int quantity) {
        inventoryRepository.increment(productId, quantity);
    }
}
