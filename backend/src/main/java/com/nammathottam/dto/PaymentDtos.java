package com.nammathottam.dto;

import com.nammathottam.entity.PaymentMethod;
import com.nammathottam.entity.PaymentStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public final class PaymentDtos {

    private PaymentDtos() {
    }

    public record CreateRazorpayOrderRequest(@NotBlank(message = "Order number is required") String orderNumber) {
    }

    /** Everything the browser needs to open Razorpay Checkout. Contains only the public key id, never the secret. */
    public record RazorpayOrderResponse(String keyId, String razorpayOrderId, long amountInPaise, String currency,
                                        String orderNumber, String customerName, String customerEmail,
                                        String customerPhone) {
    }

    public record VerifyPaymentRequest(
            @NotBlank String orderNumber,
            @NotBlank String razorpayOrderId,
            @NotBlank String razorpayPaymentId,
            @NotBlank String razorpaySignature) {
    }

    public record PaymentFailureRequest(
            @NotBlank String orderNumber,
            @NotBlank String razorpayOrderId,
            @Size(max = 255) String reason) {
    }

    public record PaymentResponse(Long id, String orderNumber, PaymentMethod method, PaymentStatus status,
                                  BigDecimal amount, String currency, String razorpayOrderId,
                                  String razorpayPaymentId, String failureReason, String customerName,
                                  LocalDateTime createdAt, LocalDateTime updatedAt) {
    }
}
