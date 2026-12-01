package com.nammathottam.controller.admin;

import com.nammathottam.dto.CommonDtos.PageResponse;
import com.nammathottam.dto.PartnerDtos.*;
import com.nammathottam.dto.StoreDtos.SosResponse;
import com.nammathottam.dto.StoreDtos.StoreRequest;
import com.nammathottam.dto.StoreDtos.StoreResponse;
import com.nammathottam.entity.KycStatus;
import com.nammathottam.entity.PayoutStatus;
import com.nammathottam.security.CurrentUser;
import com.nammathottam.service.AdminStaffService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Dark stores, store managers, delivery partners, payouts and SOS alerts. */
@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasAuthority('ROLE_ADMIN')")
public class AdminStaffController {

    private final AdminStaffService staffService;

    public AdminStaffController(AdminStaffService staffService) {
        this.staffService = staffService;
    }

    @GetMapping("/stores")
    public List<StoreResponse> stores() {
        return staffService.stores();
    }

    @PostMapping("/stores")
    @ResponseStatus(HttpStatus.CREATED)
    public StoreResponse createStore(@Valid @RequestBody StoreRequest req) {
        return staffService.createStore(req);
    }

    @PutMapping("/stores/{id}")
    public StoreResponse updateStore(@PathVariable Long id, @Valid @RequestBody StoreRequest req) {
        return staffService.updateStore(id, req);
    }

    @GetMapping("/store-managers")
    public List<ManagerResponse> managers() {
        return staffService.managers();
    }

    @PostMapping("/store-managers")
    @ResponseStatus(HttpStatus.CREATED)
    public ManagerResponse createManager(@Valid @RequestBody CreateManagerRequest req) {
        return staffService.createManager(req);
    }

    @PutMapping("/store-managers/{id}")
    public ManagerResponse updateManager(@PathVariable Long id, @Valid @RequestBody UpdateManagerRequest req) {
        return staffService.updateManager(id, req);
    }

    @GetMapping("/partners")
    public PageResponse<AdminPartnerResponse> partners(@RequestParam(required = false) KycStatus kyc,
                                                       @RequestParam(required = false) String q,
                                                       @RequestParam(defaultValue = "0") int page,
                                                       @RequestParam(defaultValue = "25") int size) {
        return staffService.partners(kyc, q, page, size);
    }

    @PutMapping("/partners/{id}/kyc")
    public AdminPartnerResponse kyc(@PathVariable Long id, @Valid @RequestBody KycDecisionRequest req) {
        return staffService.decideKyc(id, req);
    }

    @PutMapping("/partners/{id}/bank-verification")
    public AdminPartnerResponse bank(@PathVariable Long id, @RequestBody BankVerificationRequest req) {
        return staffService.setBankVerified(id, req.verified());
    }

    @PutMapping("/partners/{id}/status")
    public AdminPartnerResponse status(@PathVariable Long id, @RequestBody java.util.Map<String, Boolean> body) {
        return staffService.setPartnerEnabled(id, Boolean.TRUE.equals(body.get("enabled")));
    }

    @GetMapping("/payouts")
    public PageResponse<PayoutResponse> payouts(@RequestParam(required = false) PayoutStatus status,
                                                @RequestParam(defaultValue = "0") int page,
                                                @RequestParam(defaultValue = "25") int size) {
        return staffService.payouts(status, page, size);
    }

    @PutMapping("/payouts/{id}")
    public PayoutResponse decidePayout(@PathVariable Long id, @Valid @RequestBody PayoutDecisionRequest req) {
        return staffService.decidePayout(id, req);
    }

    @GetMapping("/sos")
    public List<SosResponse> sos() {
        return staffService.sos();
    }

    @PostMapping("/sos/{id}/resolve")
    public SosResponse resolveSos(@PathVariable Long id) {
        return staffService.resolveSos(id, CurrentUser.id());
    }
}
