package com.nammathottam.service;

import com.nammathottam.entity.Cart;
import com.nammathottam.entity.CartItem;
import com.nammathottam.entity.Coupon;
import com.nammathottam.entity.DiscountType;
import com.nammathottam.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class CartServiceTest {

    private CartService cartService;
    private CouponRepository couponRepository;
    private DeliveryZoneRepository zoneRepository;
    private Cart cart;

    @BeforeEach
    void setUp() {
        var clock = TestFixtures.clockAt(LocalDate.of(2026, 1, 10).atTime(10, 0));
        couponRepository = mock(CouponRepository.class);
        zoneRepository = mock(DeliveryZoneRepository.class);
        CouponService couponService = new CouponService(couponRepository, clock);
        DeliveryService deliveryService = new DeliveryService(zoneRepository, mock(DeliverySlotRepository.class),
                mock(OrderRepository.class), TestFixtures.props("s", "w"), clock);
        cartService = new CartService(mock(CartRepository.class), mock(ProductRepository.class),
                mock(UserRepository.class), couponService, deliveryService);

        cart = new Cart();
        cart.getItems().add(new CartItem(cart, TestFixtures.product(1, "Groundnut Oil", "360.00", "329.00", 20), 1));
        cart.getItems().add(new CartItem(cart, TestFixtures.product(2, "Palm Jaggery", "120.00", null, 20), 2));
        when(zoneRepository.findByPincode("600017"))
                .thenReturn(Optional.of(TestFixtures.zone(true, LocalTime.of(16, 0))));
    }

    @Test
    void pricesUseSellingPriceAndChargeDeliveryBelowThreshold() {
        var pricing = cartService.price(cart, "600017");
        assertThat(pricing.mrpTotal()).isEqualByComparingTo("600.00");
        assertThat(pricing.subtotal()).isEqualByComparingTo("569.00");
        assertThat(pricing.deliveryCharge()).isEqualByComparingTo("0.00"); // 569 >= 499 free delivery
        assertThat(pricing.total()).isEqualByComparingTo("569.00");
        assertThat(pricing.issues()).isEmpty();
    }

    @Test
    void couponDiscountCanPushOrderBelowFreeDeliveryThreshold() {
        Coupon c = new Coupon();
        c.setCode("FLAT100");
        c.setDiscountType(DiscountType.FLAT);
        c.setDiscountValue(new BigDecimal("100"));
        c.setMinOrderAmount(BigDecimal.ZERO);
        c.setActive(true);
        when(couponRepository.findByCodeIgnoreCase("FLAT100")).thenReturn(Optional.of(c));
        cart.setCouponCode("FLAT100");

        var pricing = cartService.price(cart, "600017");
        assertThat(pricing.discount()).isEqualByComparingTo("100.00");
        assertThat(pricing.deliveryCharge()).isEqualByComparingTo("30.00"); // 469 < 499
        assertThat(pricing.total()).isEqualByComparingTo("499.00");
    }

    @Test
    void outOfStockAndUnserviceablePincodeAreReportedAsIssues() {
        cart.getItems().add(new CartItem(cart, TestFixtures.product(3, "Ghee", "850.00", null, 0), 1));
        var pricing = cartService.price(cart, "641999");
        assertThat(pricing.issues()).anyMatch(s -> s.contains("out of stock"));
        assertThat(pricing.issues()).anyMatch(s -> s.contains("641999"));
        assertThat(pricing.deliveryCharge()).isNull();
    }

    @Test
    void quantityAboveStockIsReported() {
        cart.getItems().get(0).setQuantity(25);
        var pricing = cartService.price(cart, null);
        assertThat(pricing.issues()).anyMatch(s -> s.startsWith("Only 20 left"));
    }
}
