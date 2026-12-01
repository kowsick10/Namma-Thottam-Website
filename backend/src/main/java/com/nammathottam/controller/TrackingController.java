package com.nammathottam.controller;

import com.nammathottam.dto.PartnerDtos.RatingRequest;
import com.nammathottam.dto.PartnerDtos.TrackingResponse;
import com.nammathottam.security.CurrentUser;
import com.nammathottam.service.TrackingService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

/** Customer side of delivery: live partner location, delivery OTP and the delivery rating. */
@RestController
@RequestMapping("/api/orders/{orderNumber}")
public class TrackingController {

    private final TrackingService trackingService;

    public TrackingController(TrackingService trackingService) {
        this.trackingService = trackingService;
    }

    @GetMapping("/tracking")
    public TrackingResponse tracking(@PathVariable String orderNumber) {
        return trackingService.tracking(CurrentUser.id(), orderNumber);
    }

    @PostMapping("/rating")
    public TrackingResponse rate(@PathVariable String orderNumber, @Valid @RequestBody RatingRequest req) {
        return trackingService.rate(CurrentUser.id(), orderNumber, req);
    }
}
