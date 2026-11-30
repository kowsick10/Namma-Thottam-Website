package com.nammathottam.controller;

import com.nammathottam.dto.OrderDtos.OrderResponse;
import com.nammathottam.dto.PaymentDtos.*;
import com.nammathottam.security.CurrentUser;
import com.nammathottam.service.PaymentService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/payments")
public class PaymentController {

    private final PaymentService paymentService;

    public PaymentController(PaymentService paymentService) {
        this.paymentService = paymentService;
    }

    /** Step 1: create a Razorpay order on the server for one of the customer's orders. */
    @PostMapping("/razorpay/order")
    public RazorpayOrderResponse createOrder(@Valid @RequestBody CreateRazorpayOrderRequest req) {
        return paymentService.createRazorpayOrder(CurrentUser.id(), req.orderNumber());
    }

    /** Step 2: verify the signature returned by Razorpay Checkout. */
    @PostMapping("/razorpay/verify")
    public OrderResponse verify(@Valid @RequestBody VerifyPaymentRequest req) {
        return paymentService.verify(CurrentUser.id(), req);
    }

    /** Called when Checkout reports a failure or the customer closes the popup. */
    @PostMapping("/razorpay/failure")
    public OrderResponse failure(@Valid @RequestBody PaymentFailureRequest req) {
        return paymentService.recordFailure(CurrentUser.id(), req);
    }

    /** Razorpay server-to-server webhook. Authenticated by HMAC signature, not JWT. */
    @PostMapping("/webhook")
    public ResponseEntity<Map<String, String>> webhook(@RequestBody String rawBody,
                                                       @RequestHeader(value = "X-Razorpay-Signature", required = false) String signature) {
        boolean ok = paymentService.handleWebhook(rawBody, signature);
        return ok ? ResponseEntity.ok(Map.of("status", "ok"))
                : ResponseEntity.badRequest().body(Map.of("status", "invalid signature"));
    }
}
