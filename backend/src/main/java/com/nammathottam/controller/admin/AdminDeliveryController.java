package com.nammathottam.controller.admin;

import com.nammathottam.dto.DeliveryDtos.*;
import com.nammathottam.service.DeliveryService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/delivery")
@PreAuthorize("hasAuthority('ROLE_ADMIN')")
public class AdminDeliveryController {

    private final DeliveryService deliveryService;

    public AdminDeliveryController(DeliveryService deliveryService) {
        this.deliveryService = deliveryService;
    }

    @GetMapping("/zones")
    public List<DeliveryZoneResponse> zones() {
        return deliveryService.listZones();
    }

    @PostMapping("/zones")
    @ResponseStatus(HttpStatus.CREATED)
    public DeliveryZoneResponse createZone(@Valid @RequestBody DeliveryZoneRequest req) {
        return deliveryService.createZone(req);
    }

    @PutMapping("/zones/{id}")
    public DeliveryZoneResponse updateZone(@PathVariable Long id, @Valid @RequestBody DeliveryZoneRequest req) {
        return deliveryService.updateZone(id, req);
    }

    @DeleteMapping("/zones/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteZone(@PathVariable Long id) {
        deliveryService.deleteZone(id);
    }

    @GetMapping("/slots")
    public List<DeliverySlotResponse> slots() {
        return deliveryService.listSlots();
    }

    @PostMapping("/slots")
    @ResponseStatus(HttpStatus.CREATED)
    public DeliverySlotResponse createSlot(@Valid @RequestBody DeliverySlotRequest req) {
        return deliveryService.createSlot(req);
    }

    @PutMapping("/slots/{id}")
    public DeliverySlotResponse updateSlot(@PathVariable Long id, @Valid @RequestBody DeliverySlotRequest req) {
        return deliveryService.updateSlot(id, req);
    }

    @DeleteMapping("/slots/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteSlot(@PathVariable Long id) {
        deliveryService.deleteSlot(id);
    }
}
