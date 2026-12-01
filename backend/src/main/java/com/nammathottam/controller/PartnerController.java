package com.nammathottam.controller;

import com.nammathottam.dto.AuthDtos.AuthResponse;
import com.nammathottam.dto.CommonDtos.ApiMessage;
import com.nammathottam.dto.CommonDtos.PageResponse;
import com.nammathottam.dto.PartnerDtos.*;
import com.nammathottam.security.CurrentUser;
import com.nammathottam.service.PartnerService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Delivery partner app API. */
@RestController
public class PartnerController {

    private final PartnerService partnerService;

    public PartnerController(PartnerService partnerService) {
        this.partnerService = partnerService;
    }

    /** Public sign-up. The account can log in straight away but cannot go online until KYC is approved. */
    @PostMapping("/api/auth/partner/register")
    @ResponseStatus(HttpStatus.CREATED)
    public AuthResponse register(@Valid @RequestBody PartnerRegisterRequest req) {
        return partnerService.register(req);
    }

    @GetMapping("/api/partner/me")
    @PreAuthorize("hasAuthority('ROLE_DELIVERY_PARTNER')")
    public PartnerProfileResponse me() {
        return partnerService.profile(CurrentUser.id());
    }

    @PutMapping("/api/partner/me")
    @PreAuthorize("hasAuthority('ROLE_DELIVERY_PARTNER')")
    public PartnerProfileResponse update(@Valid @RequestBody PartnerProfileUpdateRequest req) {
        return partnerService.updateProfile(CurrentUser.id(), req);
    }

    @PutMapping("/api/partner/online")
    @PreAuthorize("hasAuthority('ROLE_DELIVERY_PARTNER')")
    public PartnerProfileResponse online(@RequestBody OnlineRequest req) {
        return partnerService.setOnline(CurrentUser.id(), req.online());
    }

    @PostMapping("/api/partner/location")
    @PreAuthorize("hasAuthority('ROLE_DELIVERY_PARTNER')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void location(@Valid @RequestBody LocationRequest req) {
        partnerService.updateLocation(CurrentUser.id(), req);
    }

    @GetMapping("/api/partner/tasks")
    @PreAuthorize("hasAuthority('ROLE_DELIVERY_PARTNER')")
    public List<TaskResponse> tasks() {
        return partnerService.tasks(CurrentUser.id());
    }

    @PostMapping("/api/partner/tasks/{id}/accept")
    @PreAuthorize("hasAuthority('ROLE_DELIVERY_PARTNER')")
    public TaskResponse accept(@PathVariable Long id) {
        return partnerService.accept(CurrentUser.id(), id);
    }

    @PostMapping("/api/partner/tasks/{id}/reject")
    @PreAuthorize("hasAuthority('ROLE_DELIVERY_PARTNER')")
    public ApiMessage reject(@PathVariable Long id, @Valid @RequestBody(required = false) RejectRequest req) {
        partnerService.reject(CurrentUser.id(), id, req == null ? null : req.reason());
        return new ApiMessage("Delivery declined. No problem - it has been offered to another partner.");
    }

    @PostMapping("/api/partner/tasks/{id}/pickup")
    @PreAuthorize("hasAuthority('ROLE_DELIVERY_PARTNER')")
    public TaskResponse pickup(@PathVariable Long id, @Valid @RequestBody PickupRequest req) {
        return partnerService.pickup(CurrentUser.id(), id, req.pickupCode());
    }

    @PostMapping("/api/partner/tasks/{id}/deliver")
    @PreAuthorize("hasAuthority('ROLE_DELIVERY_PARTNER')")
    public HistoryItem deliver(@PathVariable Long id, @Valid @RequestBody DeliverRequest req) {
        return partnerService.deliver(CurrentUser.id(), id, req);
    }

    @GetMapping("/api/partner/history")
    @PreAuthorize("hasAuthority('ROLE_DELIVERY_PARTNER')")
    public PageResponse<HistoryItem> history(@RequestParam(defaultValue = "0") int page,
                                             @RequestParam(defaultValue = "20") int size) {
        return partnerService.history(CurrentUser.id(), page, size);
    }

    @GetMapping("/api/partner/earnings")
    @PreAuthorize("hasAuthority('ROLE_DELIVERY_PARTNER')")
    public EarningsResponse earnings() {
        return partnerService.earnings(CurrentUser.id());
    }

    @PostMapping("/api/partner/payouts")
    @PreAuthorize("hasAuthority('ROLE_DELIVERY_PARTNER')")
    @ResponseStatus(HttpStatus.CREATED)
    public PayoutResponse payout(@Valid @RequestBody PayoutRequest req) {
        return partnerService.requestPayout(CurrentUser.id(), req);
    }

    @PostMapping("/api/partner/sos")
    @PreAuthorize("hasAuthority('ROLE_DELIVERY_PARTNER')")
    public ApiMessage sos(@Valid @RequestBody SosRequest req) {
        partnerService.sos(CurrentUser.id(), req);
        return new ApiMessage("Alert sent to your store and the Namma Thottam team. If you are in danger, call 112 now.");
    }
}
