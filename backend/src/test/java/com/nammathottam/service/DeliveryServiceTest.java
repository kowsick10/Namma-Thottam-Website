package com.nammathottam.service;

import com.nammathottam.entity.DeliverySlot;
import com.nammathottam.entity.DeliveryZone;
import com.nammathottam.entity.OrderStatus;
import com.nammathottam.exception.BadRequestException;
import com.nammathottam.repository.DeliverySlotRepository;
import com.nammathottam.repository.DeliveryZoneRepository;
import com.nammathottam.repository.OrderRepository;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class DeliveryServiceTest {

    private static final LocalDate TODAY = LocalDate.of(2026, 1, 10);
    private final DeliveryZone zone = TestFixtures.zone(true, LocalTime.of(16, 0));
    private final DeliverySlot evening = TestFixtures.slot(4L, LocalTime.of(16, 0), LocalTime.of(19, 0), 50);

    @Test
    void sameDaySlotAvailableBeforeCutoffWithEnoughPreparationTime() {
        LocalDateTime now = TODAY.atTime(11, 0);
        assertThat(DeliveryService.unavailableReason(zone, evening, TODAY, now, 0, 60)).isNull();
    }

    @Test
    void sameDayNotOfferedAfterCutoff() {
        LocalDateTime now = TODAY.atTime(16, 5);
        DeliverySlot night = TestFixtures.slot(5L, LocalTime.of(19, 0), LocalTime.of(21, 0), 30);
        assertThat(DeliveryService.unavailableReason(zone, night, TODAY, now, 0, 60)).contains("cutoff");
    }

    @Test
    void slotClosesWhenPreparationTimeIsNotEnough() {
        LocalDateTime now = TODAY.atTime(15, 30);
        assertThat(DeliveryService.unavailableReason(zone, evening, TODAY, now, 0, 60)).contains("closed");
    }

    @Test
    void sameDayNeverPromisedForZoneWithoutSameDayDelivery() {
        DeliveryZone nextDayOnly = TestFixtures.zone(false, LocalTime.of(16, 0));
        LocalDateTime now = TODAY.atTime(8, 0);
        assertThat(DeliveryService.unavailableReason(nextDayOnly, evening, TODAY, now, 0, 60))
                .contains("not offered");
        assertThat(DeliveryService.unavailableReason(nextDayOnly, evening, TODAY.plusDays(1), now, 0, 60)).isNull();
    }

    @Test
    void tomorrowSlotsIgnoreTodaysCutoff() {
        LocalDateTime now = TODAY.atTime(22, 0);
        assertThat(DeliveryService.unavailableReason(zone, evening, TODAY.plusDays(1), now, 0, 60)).isNull();
    }

    @Test
    void fullSlotIsUnavailable() {
        LocalDateTime now = TODAY.atTime(9, 0);
        assertThat(DeliveryService.unavailableReason(zone, evening, TODAY.plusDays(1), now, 50, 60)).contains("fully booked");
    }

    @Test
    void deliveryIsFreeAboveThreshold() {
        assertThat(DeliveryService.deliveryCharge(zone, new BigDecimal("499.00"))).isEqualByComparingTo("0");
        assertThat(DeliveryService.deliveryCharge(zone, new BigDecimal("498.99"))).isEqualByComparingTo("30");
    }

    @Test
    void validateSelectionRejectsSlotAfterCutoffAndAcceptsTomorrow() {
        DeliverySlotRepository slots = mock(DeliverySlotRepository.class);
        OrderRepository orders = mock(OrderRepository.class);
        when(slots.findById(4L)).thenReturn(Optional.of(evening));
        when(orders.countBookedInSlot(any(), eq(4L), eq(OrderStatus.CANCELLED))).thenReturn(0L);
        DeliveryService service = new DeliveryService(mock(DeliveryZoneRepository.class), slots, orders,
                TestFixtures.props("secret", "whsec"), TestFixtures.clockAt(TODAY.atTime(17, 0)));

        assertThatThrownBy(() -> service.validateSelection(zone, TODAY, 4L))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("no longer available");

        var selection = service.validateSelection(zone, TODAY.plusDays(1), 4L);
        assertThat(selection.sameDay()).isFalse();
        assertThat(selection.slot()).isSameAs(evening);
    }

    @Test
    void validateSelectionRejectsDatesOutsideBookingWindow() {
        DeliveryService service = new DeliveryService(mock(DeliveryZoneRepository.class),
                mock(DeliverySlotRepository.class), mock(OrderRepository.class),
                TestFixtures.props("secret", "whsec"), TestFixtures.clockAt(TODAY.atTime(9, 0)));
        assertThatThrownBy(() -> service.validateSelection(zone, TODAY.plusDays(5), 4L))
                .isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> service.validateSelection(zone, TODAY.minusDays(1), 4L))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void nonTamilNaduPincodeIsUnserviceable() {
        DeliveryZoneRepository zones = mock(DeliveryZoneRepository.class);
        DeliveryService service = new DeliveryService(zones, mock(DeliverySlotRepository.class),
                mock(OrderRepository.class), TestFixtures.props("s", "w"), TestFixtures.clockAt(TODAY.atTime(9, 0)));
        assertThat(service.findServiceableZone("560001")).isEmpty(); // Bengaluru
        assertThat(service.checkPincode("110001").serviceable()).isFalse(); // Delhi
    }
}
