package com.nammathottam.service;

import com.nammathottam.entity.*;
import com.nammathottam.repository.DeliveryAssignmentRepository;
import com.nammathottam.repository.DeliveryPartnerRepository;
import com.nammathottam.repository.OrderRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class FulfilmentServiceTest {

    private DeliveryAssignmentRepository assignments;
    private DeliveryPartnerRepository partners;
    private FulfilmentService service;
    private Store store;

    @BeforeEach
    void setUp() {
        assignments = mock(DeliveryAssignmentRepository.class);
        partners = mock(DeliveryPartnerRepository.class);
        service = new FulfilmentService(assignments, partners, mock(OrderRepository.class), mock(StockService.class),
                TestFixtures.props("s", "w"), TestFixtures.clockAt(LocalDate.of(2026, 1, 10).atTime(11, 0)));
        store = new Store();
        store.setId(1L);
        store.setLatitude(new BigDecimal("13.0417"));
        store.setLongitude(new BigDecimal("80.2339"));
        when(assignments.save(any())).thenAnswer(inv -> inv.getArgument(0));
    }

    private DeliveryPartner partner(long id, String lat, String lng) {
        User u = TestFixtures.user(id);
        DeliveryPartner p = new DeliveryPartner();
        p.setId(id);
        p.setUser(u);
        p.setStore(store);
        p.setKycStatus(KycStatus.APPROVED);
        p.setOnline(true);
        p.setLastLatitude(lat == null ? null : new BigDecimal(lat));
        p.setLastLongitude(lng == null ? null : new BigDecimal(lng));
        when(partners.lockById(id)).thenReturn(Optional.of(p));
        return p;
    }

    private Order packedOrder() {
        Order o = new Order();
        o.setId(9L);
        o.setStatus(OrderStatus.PACKED);
        o.setStore(store);
        return o;
    }

    @Test
    void offersThePackedOrderToTheClosestIdlePartner() {
        DeliveryPartner far = partner(10, "13.1000", "80.3000");
        DeliveryPartner near = partner(11, "13.0420", "80.2340");
        DeliveryPartner unknown = partner(12, null, null);
        when(partners.findAvailableForStore(1L)).thenReturn(List.of(far, unknown, near));

        Optional<DeliveryAssignment> offer = service.autoAssign(packedOrder());

        assertThat(offer).isPresent();
        assertThat(offer.get().getPartner()).isSameAs(near);
        assertThat(offer.get().getStatus()).isEqualTo(AssignmentStatus.OFFERED);
    }

    @Test
    void skipsPartnersWhoDeclinedOrAreBusy() {
        DeliveryPartner declined = partner(10, "13.0418", "80.2339");
        DeliveryPartner busy = partner(11, "13.0419", "80.2339");
        DeliveryPartner free = partner(12, "13.2000", "80.3000");
        when(partners.findAvailableForStore(1L)).thenReturn(List.of(declined, busy, free));
        when(assignments.partnerIdsForOrder(eq(9L), eq(List.of(AssignmentStatus.REJECTED)))).thenReturn(List.of(10L));
        when(assignments.countByPartnerIdAndStatusIn(eq(11L), anyCollection())).thenReturn(1L);

        assertThat(service.autoAssign(packedOrder())).get()
                .extracting(DeliveryAssignment::getPartner).isSameAs(free);
    }

    @Test
    void waitsWhenNobodyIsFree() {
        when(partners.findAvailableForStore(1L)).thenReturn(List.of());

        assertThat(service.autoAssign(packedOrder())).isEmpty();
        verify(assignments, never()).save(any());
    }

    @Test
    void doesNotOfferOrdersThatAreNotPacked() {
        Order o = packedOrder();
        o.setStatus(OrderStatus.CONFIRMED);

        assertThat(service.autoAssign(o)).isEmpty();
        verifyNoInteractions(partners);
    }

    @Test
    void rankedCandidatesExcludesGivenPartners() {
        DeliveryPartner a = partner(10, "13.0418", "80.2339");
        DeliveryPartner b = partner(11, "13.0500", "80.2400");
        when(partners.findAvailableForStore(1L)).thenReturn(List.of(a, b));

        assertThat(service.rankedCandidates(store, Set.of(10L))).containsExactly(b);
    }

    @Test
    void haversineDistanceIsAccurate() {
        // Chennai Central to Chennai airport is roughly 14-15 km in a straight line
        assertThat(FulfilmentService.haversineKm(13.0827, 80.2757, 12.9941, 80.1709)).isCloseTo(14.9, within(0.6));
    }
}
