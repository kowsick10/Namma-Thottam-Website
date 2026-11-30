package com.nammathottam.controller;

import com.nammathottam.dto.DeliveryDtos.DeliveryOptionsResponse;
import com.nammathottam.dto.DeliveryDtos.PincodeCheckResponse;
import com.nammathottam.service.DeliveryService;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/delivery")
public class DeliveryController {

    private final DeliveryService deliveryService;

    public DeliveryController(DeliveryService deliveryService) {
        this.deliveryService = deliveryService;
    }

    @GetMapping("/check")
    public PincodeCheckResponse check(@RequestParam String pincode) {
        return deliveryService.checkPincode(pincode.trim());
    }

    @GetMapping("/slots")
    public DeliveryOptionsResponse slots(@RequestParam String pincode) {
        return deliveryService.getOptions(pincode.trim());
    }
}
