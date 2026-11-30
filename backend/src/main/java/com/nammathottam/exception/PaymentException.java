package com.nammathottam.exception;

import org.springframework.http.HttpStatus;

public class PaymentException extends ApiException {

    public PaymentException(String message) {
        super(HttpStatus.BAD_GATEWAY, message);
    }

    public PaymentException(HttpStatus status, String message) {
        super(status, message);
    }
}
