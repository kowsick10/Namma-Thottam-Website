package com.nammathottam.util;

public final class ValidationPatterns {

    /** Indian mobile numbers: 10 digits starting with 6-9. */
    public static final String PHONE = "^[6-9]\\d{9}$";

    /** Tamil Nadu PIN codes are in the range 600000 - 643999. */
    public static final String TN_PINCODE = "^6[0-4]\\d{4}$";

    /** 8-64 chars, at least one letter and one digit. */
    public static final String PASSWORD = "^(?=.*[A-Za-z])(?=.*\\d).{8,64}$";

    private ValidationPatterns() {
    }
}
