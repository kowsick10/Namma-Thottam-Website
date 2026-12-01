package com.nammathottam.controller;

import com.nammathottam.dto.CommonDtos.PageResponse;
import com.nammathottam.dto.StoreDtos.*;
import com.nammathottam.entity.OrderStatus;
import com.nammathottam.entity.StockMovementType;
import com.nammathottam.security.CurrentUser;
import com.nammathottam.service.PurchasingService;
import com.nammathottam.service.StockService;
import com.nammathottam.service.StoreOpsService;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;

/** Dark store dashboard API. Every call is scoped to the store the logged-in manager is assigned to. */
@RestController
@RequestMapping("/api/store")
@PreAuthorize("hasAuthority('ROLE_STORE_MANAGER')")
public class StoreController {

    private final StoreOpsService storeOps;
    private final StockService stock;
    private final PurchasingService purchasing;

    public StoreController(StoreOpsService storeOps, StockService stock, PurchasingService purchasing) {
        this.storeOps = storeOps;
        this.stock = stock;
        this.purchasing = purchasing;
    }

    // ---------------------------------------------------------------- dashboard & settings

    @GetMapping("/dashboard")
    public StoreDashboardResponse dashboard() {
        return storeOps.dashboard(CurrentUser.id());
    }

    @GetMapping("/me")
    public StoreResponse store() {
        return storeOps.store(CurrentUser.id());
    }

    @PutMapping("/settings")
    public StoreResponse settings(@Valid @RequestBody StoreSettingsRequest req) {
        return storeOps.updateSettings(CurrentUser.id(), req);
    }

    // ---------------------------------------------------------------- orders

    @GetMapping("/queue")
    public List<StoreOrderCard> queue() {
        return storeOps.queue(CurrentUser.id());
    }

    @GetMapping("/orders")
    public PageResponse<StoreOrderCard> orders(@RequestParam(required = false) OrderStatus status,
                                               @RequestParam(required = false) String q,
                                               @RequestParam(required = false)
                                               @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate deliveryDate,
                                               @RequestParam(defaultValue = "0") int page,
                                               @RequestParam(defaultValue = "20") int size) {
        return storeOps.search(CurrentUser.id(), status, q, deliveryDate, page, size);
    }

    @GetMapping("/orders/{id}")
    public StoreOrderDetail order(@PathVariable Long id) {
        return storeOps.detail(CurrentUser.id(), id);
    }

    @PostMapping("/orders/{id}/accept")
    public StoreOrderDetail accept(@PathVariable Long id) {
        return storeOps.accept(CurrentUser.id(), id);
    }

    @PostMapping("/orders/{id}/pick")
    public StoreOrderDetail pick(@PathVariable Long id, @Valid @RequestBody PickRequest req) {
        return storeOps.pick(CurrentUser.id(), id, req);
    }

    @PostMapping("/orders/{id}/pack")
    public StoreOrderDetail pack(@PathVariable Long id) {
        return storeOps.pack(CurrentUser.id(), id);
    }

    @PostMapping("/orders/{id}/cancel")
    public StoreOrderDetail cancel(@PathVariable Long id, @Valid @RequestBody ReasonRequest req) {
        return storeOps.cancel(CurrentUser.id(), id, req.reason());
    }

    @PostMapping("/orders/{id}/assign")
    public StoreOrderDetail assign(@PathVariable Long id, @Valid @RequestBody AssignPartnerRequest req) {
        return storeOps.assign(CurrentUser.id(), id, req.partnerId());
    }

    // ---------------------------------------------------------------- stock

    @GetMapping("/stock")
    public PageResponse<StockItemResponse> stockList(@RequestParam(required = false) String q,
                                                     @RequestParam(defaultValue = "false") boolean lowOnly,
                                                     @RequestParam(defaultValue = "0") int page,
                                                     @RequestParam(defaultValue = "25") int size) {
        storeOps.requireStore(CurrentUser.id());
        return stock.list(q, lowOnly, page, size);
    }

    @GetMapping("/stock/scan")
    public ScanResponse scan(@RequestParam String barcode) {
        storeOps.requireStore(CurrentUser.id());
        return stock.scan(barcode);
    }

    @GetMapping("/stock/{productId}/batches")
    public List<BatchResponse> batches(@PathVariable Long productId) {
        storeOps.requireStore(CurrentUser.id());
        return stock.batches(productId);
    }

    @GetMapping("/stock/expiring")
    public List<BatchResponse> expiring(@RequestParam(defaultValue = "7") int days) {
        storeOps.requireStore(CurrentUser.id());
        return stock.expiring(days);
    }

    @PostMapping("/stock/receive")
    @ResponseStatus(HttpStatus.CREATED)
    public BatchResponse receive(@Valid @RequestBody ReceiveStockRequest req) {
        storeOps.requireStore(CurrentUser.id());
        return stock.receive(CurrentUser.id(), req);
    }

    @PostMapping("/stock/adjust")
    public StockItemResponse adjust(@Valid @RequestBody AdjustStockRequest req) {
        storeOps.requireStore(CurrentUser.id());
        return stock.adjust(CurrentUser.id(), req);
    }

    @PutMapping("/stock/{productId}/threshold")
    public StockItemResponse threshold(@PathVariable Long productId, @Valid @RequestBody ThresholdRequest req) {
        storeOps.requireStore(CurrentUser.id());
        return stock.setThreshold(productId, req.lowStockThreshold());
    }

    @GetMapping("/stock/movements")
    public PageResponse<MovementResponse> movements(@RequestParam(required = false) Long productId,
                                                    @RequestParam(required = false) StockMovementType type,
                                                    @RequestParam(defaultValue = "0") int page,
                                                    @RequestParam(defaultValue = "30") int size) {
        storeOps.requireStore(CurrentUser.id());
        return stock.movements(productId, type, page, size);
    }

    @GetMapping("/stock/replenishment")
    public List<ReplenishmentSuggestion> replenishment() {
        storeOps.requireStore(CurrentUser.id());
        return stock.replenishment();
    }

    // ---------------------------------------------------------------- suppliers & purchase orders

    @GetMapping("/suppliers")
    public List<SupplierResponse> suppliers() {
        storeOps.requireStore(CurrentUser.id());
        return purchasing.suppliers();
    }

    @PostMapping("/suppliers")
    @ResponseStatus(HttpStatus.CREATED)
    public SupplierResponse createSupplier(@Valid @RequestBody SupplierRequest req) {
        storeOps.requireStore(CurrentUser.id());
        return purchasing.createSupplier(req);
    }

    @PutMapping("/suppliers/{id}")
    public SupplierResponse updateSupplier(@PathVariable Long id, @Valid @RequestBody SupplierRequest req) {
        storeOps.requireStore(CurrentUser.id());
        return purchasing.updateSupplier(id, req);
    }

    @GetMapping("/purchase-orders")
    public PageResponse<PurchaseOrderResponse> purchaseOrders(@RequestParam(defaultValue = "0") int page,
                                                              @RequestParam(defaultValue = "20") int size) {
        return purchasing.list(storeOps.requireStore(CurrentUser.id()), page, size);
    }

    @GetMapping("/purchase-orders/{id}")
    public PurchaseOrderResponse purchaseOrder(@PathVariable Long id) {
        return purchasing.get(storeOps.requireStore(CurrentUser.id()), id);
    }

    @PostMapping("/purchase-orders")
    @ResponseStatus(HttpStatus.CREATED)
    public PurchaseOrderResponse createPurchaseOrder(@Valid @RequestBody PurchaseOrderRequest req) {
        return purchasing.create(storeOps.requireStore(CurrentUser.id()), CurrentUser.id(), req);
    }

    @PostMapping("/purchase-orders/{id}/ordered")
    public PurchaseOrderResponse markOrdered(@PathVariable Long id) {
        return purchasing.markOrdered(storeOps.requireStore(CurrentUser.id()), id);
    }

    @PostMapping("/purchase-orders/{id}/cancel")
    public PurchaseOrderResponse cancelPurchaseOrder(@PathVariable Long id) {
        return purchasing.cancel(storeOps.requireStore(CurrentUser.id()), id);
    }

    @PostMapping("/purchase-orders/{id}/receive")
    public PurchaseOrderResponse receivePurchaseOrder(@PathVariable Long id,
                                                      @Valid @RequestBody ReceivePurchaseOrderRequest req) {
        return purchasing.receive(storeOps.requireStore(CurrentUser.id()), CurrentUser.id(), id, req);
    }

    // ---------------------------------------------------------------- partners, staff, safety

    @GetMapping("/partners")
    public List<StorePartnerResponse> partners() {
        return storeOps.partners(CurrentUser.id());
    }

    @PostMapping("/partners/{id}/settle-cash")
    public CashSettlementResponse settleCash(@PathVariable Long id) {
        return storeOps.settleCash(CurrentUser.id(), id);
    }

    @GetMapping("/staff")
    public List<StaffMember> staff() {
        return storeOps.staff(CurrentUser.id());
    }

    @GetMapping("/sos")
    public List<SosResponse> sos() {
        return storeOps.sos(CurrentUser.id());
    }

    @PostMapping("/sos/{id}/resolve")
    public SosResponse resolveSos(@PathVariable Long id) {
        return storeOps.resolveSos(CurrentUser.id(), id);
    }

    // ---------------------------------------------------------------- reports

    @GetMapping("/reports")
    public StoreReportResponse report(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                      @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return storeOps.report(CurrentUser.id(), from, to);
    }

    @GetMapping("/reports/orders.csv")
    public ResponseEntity<byte[]> reportCsv(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        // UTF-8 BOM so Excel shows the rupee symbol and Tamil names correctly
        byte[] body = ("﻿" + storeOps.reportCsv(CurrentUser.id(), from, to)).getBytes(StandardCharsets.UTF_8);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"store-orders-" + from + "-to-" + to + ".csv\"")
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .body(body);
    }
}
