package com.nammathottam.util;

import java.math.BigDecimal;
import java.math.RoundingMode;

public final class MoneyUtil {

    private MoneyUtil() {
    }

    public static BigDecimal scale(BigDecimal value) {
        return (value == null ? BigDecimal.ZERO : value).setScale(2, RoundingMode.HALF_UP);
    }

    /** Converts rupees to paise for Razorpay (which expects the smallest currency unit). */
    public static long toPaise(BigDecimal rupees) {
        return scale(rupees).movePointRight(2).longValueExact();
    }

    public static int discountPercent(BigDecimal price, BigDecimal sellingPrice) {
        if (price == null || sellingPrice == null || price.signum() <= 0 || sellingPrice.compareTo(price) >= 0) {
            return 0;
        }
        return price.subtract(sellingPrice)
                .multiply(BigDecimal.valueOf(100))
                .divide(price, 0, RoundingMode.HALF_UP)
                .intValue();
    }
}
