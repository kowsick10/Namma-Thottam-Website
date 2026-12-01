package com.nammathottam.service;

import com.nammathottam.config.AppProperties;
import com.nammathottam.entity.*;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;

public final class TestFixtures {

    static final ZoneId IST = ZoneId.of("Asia/Kolkata");

    private TestFixtures() {
    }

    static Clock clockAt(LocalDateTime time) {
        return Clock.fixed(time.atZone(IST).toInstant(), IST);
    }

    public static AppProperties props(String razorpaySecret, String webhookSecret) {
        return new AppProperties("Asia/Kolkata", "http://localhost:5173",
                new AppProperties.Cors(List.of("http://localhost:5173")),
                new AppProperties.Jwt("bmFtbWEtdGhvdHRhbS10ZXN0LXNlY3JldC1rZXktMzItYnl0ZXMtbWluaW11bQ==", 60),
                new AppProperties.Admin("admin@test.in", "Admin@12345", "Admin"),
                new AppProperties.Uploads("target/test-uploads"),
                new AppProperties.Mail("no-reply@test.in"),
                new AppProperties.Razorpay("rzp_test_key", razorpaySecret, webhookSecret, "https://api.razorpay.com/v1"),
                new AppProperties.Delivery(60, 2),
                new AppProperties.Orders(30),
                new AppProperties.Partner(new BigDecimal("35"), 10, new BigDecimal("100"), 120, new BigDecimal("100"), 1));
    }

    static Category category() {
        Category c = new Category();
        c.setId(1L);
        c.setName("Natural Oils");
        c.setSlug("natural-oils");
        c.setActive(true);
        return c;
    }

    static Product product(long id, String name, String price, String discountPrice, int stock) {
        Product p = new Product();
        p.setId(id);
        p.setName(name);
        p.setSlug(name.toLowerCase().replace(' ', '-'));
        p.setCategory(category());
        p.setPrice(new BigDecimal(price));
        p.setDiscountPrice(discountPrice == null ? null : new BigDecimal(discountPrice));
        p.setUnitQuantity(BigDecimal.ONE);
        p.setUnit(Unit.LITRE);
        p.setActive(true);
        Inventory inv = new Inventory();
        inv.setProduct(p);
        inv.setQuantity(stock);
        p.setInventory(inv);
        return p;
    }

    static DeliveryZone zone(boolean sameDay, LocalTime cutoff) {
        DeliveryZone z = new DeliveryZone();
        z.setId(1L);
        z.setPincode("600017");
        z.setAreaName("T. Nagar");
        z.setDistrict("Chennai");
        z.setServiceable(true);
        z.setSameDayAvailable(sameDay);
        z.setSameDayCutoff(cutoff);
        z.setDeliveryCharge(new BigDecimal("30.00"));
        z.setFreeDeliveryAbove(new BigDecimal("499.00"));
        z.setMinOrderAmount(new BigDecimal("99.00"));
        return z;
    }

    static DeliverySlot slot(long id, LocalTime start, LocalTime end, int max) {
        DeliverySlot s = new DeliverySlot();
        s.setId(id);
        s.setLabel(start + " - " + end);
        s.setStartTime(start);
        s.setEndTime(end);
        s.setMaxOrders(max);
        s.setActive(true);
        return s;
    }

    static User user(long id) {
        User u = new User();
        u.setId(id);
        u.setFullName("Meena Kumar");
        u.setEmail("meena@example.com");
        u.setPhone("9876543210");
        return u;
    }
}
