package com.nammathottam.service;

import com.nammathottam.config.AppProperties;
import com.nammathottam.exception.PaymentException;
import com.nammathottam.util.HmacUtil;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.Map;

/**
 * Thin client for the Razorpay Orders API plus signature verification helpers.
 * The key secret never leaves the server.
 */
@Component
public class RazorpayGateway {

    private static final Logger log = LoggerFactory.getLogger(RazorpayGateway.class);

    private final RestClient restClient;
    private final AppProperties.Razorpay config;

    public RazorpayGateway(RestClient razorpayRestClient, AppProperties props) {
        this.restClient = razorpayRestClient;
        this.config = props.razorpay();
    }

    public boolean isConfigured() {
        return config.isConfigured();
    }

    public String keyId() {
        return config.keyId();
    }

    /** Creates a Razorpay order and returns its id (order_xxx). */
    @SuppressWarnings("unchecked")
    public String createOrder(long amountInPaise, String receipt, Map<String, String> notes) {
        if (!isConfigured()) {
            throw new PaymentException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Online payment is not available right now. Please choose Cash on Delivery.");
        }
        String basic = Base64.getEncoder().encodeToString(
                (config.keyId() + ":" + config.keySecret()).getBytes(StandardCharsets.UTF_8));
        Map<String, Object> body = Map.of(
                "amount", amountInPaise,
                "currency", "INR",
                "receipt", receipt,
                "notes", notes);
        try {
            Map<String, Object> response = restClient.post()
                    .uri("/orders")
                    .header(HttpHeaders.AUTHORIZATION, "Basic " + basic)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(Map.class);
            if (response == null || response.get("id") == null) {
                throw new PaymentException("Payment gateway returned an empty response");
            }
            return String.valueOf(response.get("id"));
        } catch (RestClientException e) {
            log.error("Razorpay order creation failed for receipt {}: {}", receipt, e.getMessage());
            throw new PaymentException("Could not start the payment. Please try again in a moment.");
        }
    }

    /** Checkout callback signature: HMAC_SHA256(razorpay_order_id + "|" + razorpay_payment_id, key_secret). */
    public boolean verifyPaymentSignature(String razorpayOrderId, String razorpayPaymentId, String signature) {
        if (!isConfigured()) {
            return false;
        }
        String expected = HmacUtil.hmacSha256Hex(razorpayOrderId + "|" + razorpayPaymentId, config.keySecret());
        return HmacUtil.secureEquals(expected, signature);
    }

    /** Webhook signature: HMAC_SHA256(raw request body, webhook_secret). */
    public boolean verifyWebhookSignature(String rawBody, String signature) {
        String secret = config.webhookSecret();
        if (secret == null || secret.isBlank()) {
            log.warn("Received Razorpay webhook but NT_RAZORPAY_WEBHOOK_SECRET is not configured - ignoring it");
            return false;
        }
        return HmacUtil.secureEquals(HmacUtil.hmacSha256Hex(rawBody, secret), signature);
    }
}
