package com.nammathottam.service;

import com.nammathottam.entity.Coupon;
import com.nammathottam.entity.DiscountType;
import com.nammathottam.repository.CouponRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

class CouponServiceTest {

    private static final LocalDateTime NOW = LocalDateTime.of(2026, 1, 10, 11, 0);
    private CouponService service;

    @BeforeEach
    void setUp() {
        service = new CouponService(mock(CouponRepository.class), TestFixtures.clockAt(NOW));
    }

    private static Coupon coupon(DiscountType type, String value, String min, String max) {
        Coupon c = new Coupon();
        c.setCode("TEST");
        c.setDiscountType(type);
        c.setDiscountValue(new BigDecimal(value));
        c.setMinOrderAmount(new BigDecimal(min));
        c.setMaxDiscount(max == null ? null : new BigDecimal(max));
        c.setActive(true);
        c.setValidFrom(NOW.minusDays(1));
        c.setValidTo(NOW.plusDays(1));
        return c;
    }

    @Test
    void percentDiscountIsCappedAtMaxDiscount() {
        var result = service.evaluate(coupon(DiscountType.PERCENT, "10", "299", "100"), new BigDecimal("1500.00"));
        assertThat(result.valid()).isTrue();
        assertThat(result.discount()).isEqualByComparingTo("100.00");
    }

    @Test
    void percentDiscountBelowCap() {
        var result = service.evaluate(coupon(DiscountType.PERCENT, "10", "299", "100"), new BigDecimal("455.00"));
        assertThat(result.discount()).isEqualByComparingTo("45.50");
    }

    @Test
    void flatDiscountNeverExceedsSubtotal() {
        var result = service.evaluate(coupon(DiscountType.FLAT, "50", "0", null), new BigDecimal("40.00"));
        assertThat(result.valid()).isTrue();
        assertThat(result.discount()).isEqualByComparingTo("40.00");
    }

    @Test
    void rejectsWhenBelowMinimumOrder() {
        var result = service.evaluate(coupon(DiscountType.FLAT, "50", "599", null), new BigDecimal("500.00"));
        assertThat(result.valid()).isFalse();
        assertThat(result.message()).contains("99.00");
    }

    @Test
    void rejectsExpiredCoupon() {
        Coupon c = coupon(DiscountType.FLAT, "50", "0", null);
        c.setValidTo(NOW.minusMinutes(1));
        assertThat(service.evaluate(c, new BigDecimal("1000")).valid()).isFalse();
    }

    @Test
    void rejectsCouponThatReachedUsageLimit() {
        Coupon c = coupon(DiscountType.FLAT, "50", "0", null);
        c.setUsageLimit(10);
        c.setUsedCount(10);
        var result = service.evaluate(c, new BigDecimal("1000"));
        assertThat(result.valid()).isFalse();
        assertThat(result.message()).contains("usage limit");
    }

    @Test
    void rejectsInactiveCoupon() {
        Coupon c = coupon(DiscountType.PERCENT, "10", "0", null);
        c.setActive(false);
        assertThat(service.evaluate(c, new BigDecimal("1000")).valid()).isFalse();
    }
}
