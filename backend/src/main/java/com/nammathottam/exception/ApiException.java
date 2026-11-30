package com.nammathottam.exception;

import org.springframework.http.HttpStatus;

/** Base class for all business exceptions. The message is safe to show to end users. */
public class ApiException extends RuntimeException {

    private final HttpStatus status;

    public ApiException(HttpStatus status, String message) {
        super(message);
        this.status = status;
    }

    public HttpStatus getStatus() {
        return status;
    }
}
