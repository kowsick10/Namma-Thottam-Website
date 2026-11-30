package com.nammathottam.service;

import com.nammathottam.dto.CouponDtos.CouponRequest;
import com.nammathottam.dto.CouponDtos.CouponResponse;
import com.nammathottam.entity.Coupon;
import com.nammathottam.entity.DiscountType;
import com.nammathottam.exception.BadRequestException;
import com.nammathottam.exception.ConflictException;
import com.nammathottam.exception.ResourceNotFoundException;
import com.nammathottam.repository.CouponRepository;
import com.nammathottam.util.DtoMapper;
import com.nammathottam.util.MoneyUtil;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;

@Service
public class CouponService {

    /** Outcome of evaluating a coupon against a cart subtotal. */
    public record CouponEvaluation(boolean valid, Coupon coupon, BigDecimal discount, String message) {

        static CouponEvaluation invalid(String message) {
            return new CouponEvaluation(false, null, BigDecimal.ZERO, message);
        }
    }

    private final CouponRepository couponRepository;
    private final Clock clock;

    public CouponService(CouponRepository couponRepository, Clock clock) {
        this.couponRepository = couponRepository;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public CouponEvaluation evaluate(String code, BigDecimal subtotal) {
        if (code == null || code.isBlank()) {
            return CouponEvaluation.invalid("Enter a coupon code");
        }
        return couponRepository.findByCodeIgnoreCase(code.trim())
                .map(c -> evaluate(c, subtotal))
                .orElseGet(() -> CouponEvaluation.invalid("Coupon code " + code.toUpperCase(Locale.ROOT) + " is not valid"));
    }

    /** Pure business rule - also unit tested directly. */
    public CouponEvaluation evaluate(Coupon c, BigDecimal subtotal) {
        LocalDateTime now = LocalDateTime.now(clock);
        if (!c.isActive()) {
            return CouponEvaluation.invalid("This coupon is no longer active");
        }
        if (c.getValidFrom() != null && now.isBefore(c.getValidFrom())) {
            return CouponEvaluation.invalid("This coupon is not active yet");
        }
        if (c.getValidTo() != null && now.isAfter(c.getValidTo())) {
            return CouponEvaluation.invalid("This coupon has expired");
        }
        if (c.getUsageLimit() != null && c.getUsedCount() >= c.getUsageLimit()) {
            return CouponEvaluation.invalid("This coupon has reached its usage limit");
        }
        if (subtotal.compareTo(c.getMinOrderAmount()) < 0) {
            BigDecimal more = c.getMinOrderAmount().subtract(subtotal);
            return CouponEvaluation.invalid("Add items worth ₹" + MoneyUtil.scale(more).toPlainString()
                    + " more to use " + c.getCode());
        }
        BigDecimal discount;
        if (c.getDiscountType() == DiscountType.PERCENT) {
            discount = subtotal.multiply(c.getDiscountValue()).divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
            if (c.getMaxDiscount() != null && discount.compareTo(c.getMaxDiscount()) > 0) {
                discount = c.getMaxDiscount();
            }
        } else {
            discount = c.getDiscountValue();
        }
        discount = MoneyUtil.scale(discount.min(subtotal));
        return new CouponEvaluation(true, c, discount, "You saved ₹" + discount.toPlainString() + " with " + c.getCode());
    }

    @Transactional(readOnly = true)
    public List<CouponResponse> listPublic() {
        LocalDateTime now = LocalDateTime.now(clock);
        return couponRepository.findByActiveTrueOrderByIdAsc().stream()
                .filter(c -> c.getValidTo() == null || c.getValidTo().isAfter(now))
                .filter(c -> c.getValidFrom() == null || !c.getValidFrom().isAfter(now))
                .filter(c -> c.getUsageLimit() == null || c.getUsedCount() < c.getUsageLimit())
                .map(DtoMapper::toCoupon).toList();
    }

    @Transactional(readOnly = true)
    public List<CouponResponse> listAll() {
        return couponRepository.findAllByOrderByIdDesc().stream().map(DtoMapper::toCoupon).toList();
    }

    @Transactional
    public CouponResponse create(CouponRequest req) {
        validate(req);
        if (couponRepository.existsByCodeIgnoreCase(req.code())) {
            throw new ConflictException("Coupon code already exists");
        }
        Coupon c = new Coupon();
        apply(c, req);
        return DtoMapper.toCoupon(couponRepository.save(c));
    }

    @Transactional
    public CouponResponse update(Long id, CouponRequest req) {
        validate(req);
        Coupon c = require(id);
        if (!c.getCode().equalsIgnoreCase(req.code()) && couponRepository.existsByCodeIgnoreCase(req.code())) {
            throw new ConflictException("Coupon code already exists");
        }
        apply(c, req);
        return DtoMapper.toCoupon(c);
    }

    @Transactional
    public void delete(Long id) {
        couponRepository.delete(require(id));
    }

    @Transactional
    public void incrementUsage(Coupon coupon) {
        coupon.setUsedCount(coupon.getUsedCount() + 1);
    }

    @Transactional
    public void decrementUsage(String code) {
        if (code == null) {
            return;
        }
        couponRepository.findByCodeIgnoreCase(code)
                .filter(c -> c.getUsedCount() > 0)
                .ifPresent(c -> c.setUsedCount(c.getUsedCount() - 1));
    }

    private Coupon require(Long id) {
        return couponRepository.findById(id).orElseThrow(() -> ResourceNotFoundException.of("Coupon", id));
    }

    private static void validate(CouponRequest req) {
        if (req.discountType() == DiscountType.PERCENT && req.discountValue().compareTo(BigDecimal.valueOf(90)) > 0) {
            throw new BadRequestException("Percentage discount cannot exceed 90%");
        }
        if (req.validFrom() != null && req.validTo() != null && !req.validTo().isAfter(req.validFrom())) {
            throw new BadRequestException("'Valid to' must be after 'Valid from'");
        }
    }

    private static void apply(Coupon c, CouponRequest req) {
        c.setCode(req.code().trim().toUpperCase(Locale.ROOT));
        c.setDescription(req.description());
        c.setDiscountType(req.discountType());
        c.setDiscountValue(req.discountValue());
        c.setMinOrderAmount(req.minOrderAmount());
        c.setMaxDiscount(req.maxDiscount());
        c.setValidFrom(req.validFrom());
        c.setValidTo(req.validTo());
        c.setUsageLimit(req.usageLimit());
        c.setActive(req.active());
    }
}
