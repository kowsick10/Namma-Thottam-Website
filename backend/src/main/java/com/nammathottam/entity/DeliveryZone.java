package com.nammathottam.entity;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.LocalTime;

/** A serviceable (or explicitly unserviceable) Tamil Nadu PIN code and its delivery rules. */
@Entity
@Table(name = "delivery_zones")
public class DeliveryZone {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 6)
    private String pincode;

    @Column(name = "area_name", nullable = false, length = 120)
    private String areaName;

    @Column(nullable = false, length = 80)
    private String district;

    @Column(nullable = false)
    private boolean serviceable = true;

    @Column(name = "same_day_available", nullable = false)
    private boolean sameDayAvailable = true;

    /** Orders placed after this time are not eligible for same-day delivery. */
    @Column(name = "same_day_cutoff", nullable = false)
    private LocalTime sameDayCutoff = LocalTime.of(16, 0);

    @Column(name = "delivery_charge", nullable = false, precision = 10, scale = 2)
    private BigDecimal deliveryCharge = BigDecimal.valueOf(30);

    @Column(name = "free_delivery_above", nullable = false, precision = 10, scale = 2)
    private BigDecimal freeDeliveryAbove = BigDecimal.valueOf(499);

    @Column(name = "min_order_amount", nullable = false, precision = 10, scale = 2)
    private BigDecimal minOrderAmount = BigDecimal.ZERO;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "store_id")
    private Store store;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getPincode() { return pincode; }
    public void setPincode(String pincode) { this.pincode = pincode; }
    public String getAreaName() { return areaName; }
    public void setAreaName(String areaName) { this.areaName = areaName; }
    public String getDistrict() { return district; }
    public void setDistrict(String district) { this.district = district; }
    public boolean isServiceable() { return serviceable; }
    public void setServiceable(boolean serviceable) { this.serviceable = serviceable; }
    public boolean isSameDayAvailable() { return sameDayAvailable; }
    public void setSameDayAvailable(boolean sameDayAvailable) { this.sameDayAvailable = sameDayAvailable; }
    public LocalTime getSameDayCutoff() { return sameDayCutoff; }
    public void setSameDayCutoff(LocalTime sameDayCutoff) { this.sameDayCutoff = sameDayCutoff; }
    public BigDecimal getDeliveryCharge() { return deliveryCharge; }
    public void setDeliveryCharge(BigDecimal deliveryCharge) { this.deliveryCharge = deliveryCharge; }
    public BigDecimal getFreeDeliveryAbove() { return freeDeliveryAbove; }
    public void setFreeDeliveryAbove(BigDecimal freeDeliveryAbove) { this.freeDeliveryAbove = freeDeliveryAbove; }
    public BigDecimal getMinOrderAmount() { return minOrderAmount; }
    public void setMinOrderAmount(BigDecimal minOrderAmount) { this.minOrderAmount = minOrderAmount; }

    public Store getStore() { return store; }
    public void setStore(Store store) { this.store = store; }
}
