package com.nammathottam.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.List;

/** Strongly typed view of the "app.*" settings in application.yml (values come from environment variables). */
@ConfigurationProperties(prefix = "app")
public record AppProperties(String timezone,
                            String frontendUrl,
                            Cors cors,
                            Jwt jwt,
                            Admin admin,
                            Uploads uploads,
                            Mail mail,
                            Razorpay razorpay,
                            Delivery delivery,
                            Orders orders,
                            Partner partner) {

    public record Cors(List<String> allowedOrigins) {
    }

    public record Jwt(String secret, long expirationMinutes) {
    }

    public record Admin(String email, String password, String name) {
    }

    public record Uploads(String dir) {
    }

    public record Mail(String from) {
    }

    public record Razorpay(String keyId, String keySecret, String webhookSecret, String baseUrl) {

        public boolean isConfigured() {
            return keyId != null && !keyId.isBlank() && keySecret != null && !keySecret.isBlank();
        }
    }

    public record Delivery(int preparationMinutes, int bookingDaysAhead) {
    }

    public record Orders(int unpaidTimeoutMinutes) {
    }

    /**
     * Delivery partner pay and dispatch rules. Partners are paid per completed delivery plus a daily bonus;
     * there are deliberately no time-based penalties or speed targets.
     */
    public record Partner(java.math.BigDecimal basePay, int dailyIncentiveTarget, java.math.BigDecimal dailyIncentiveBonus,
                          int offerTimeoutSeconds, java.math.BigDecimal minPayout, int maxActiveDeliveries) {
    }
}
