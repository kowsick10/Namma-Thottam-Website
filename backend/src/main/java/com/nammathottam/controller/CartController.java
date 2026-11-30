package com.nammathottam.controller;

import com.nammathottam.dto.CartDtos.*;
import com.nammathottam.security.CurrentUser;
import com.nammathottam.service.CartService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

/**
 * Cart of the logged-in customer. Every endpoint accepts an optional ?pincode= so the response can
 * include delivery charge and free-delivery progress for the customer's selected location.
 */
@RestController
@RequestMapping("/api/cart")
public class CartController {

    private final CartService cartService;

    public CartController(CartService cartService) {
        this.cartService = cartService;
    }

    @GetMapping
    public CartResponse get(@RequestParam(required = false) String pincode) {
        return cartService.getCart(CurrentUser.id(), pincode);
    }

    @PostMapping("/items")
    public CartResponse add(@Valid @RequestBody CartItemRequest req, @RequestParam(required = false) String pincode) {
        return cartService.addItem(CurrentUser.id(), req, pincode);
    }

    @PutMapping("/items/{productId}")
    public CartResponse update(@PathVariable Long productId, @Valid @RequestBody UpdateQuantityRequest req,
                               @RequestParam(required = false) String pincode) {
        return cartService.updateQuantity(CurrentUser.id(), productId, req.quantity(), pincode);
    }

    @DeleteMapping("/items/{productId}")
    public CartResponse remove(@PathVariable Long productId, @RequestParam(required = false) String pincode) {
        return cartService.removeItem(CurrentUser.id(), productId, pincode);
    }

    @DeleteMapping
    public CartResponse clear() {
        return cartService.clear(CurrentUser.id());
    }

    @PostMapping("/merge")
    public CartResponse merge(@Valid @RequestBody MergeCartRequest req, @RequestParam(required = false) String pincode) {
        return cartService.merge(CurrentUser.id(), req, pincode);
    }

    @PostMapping("/coupon")
    public CartResponse applyCoupon(@Valid @RequestBody ApplyCouponRequest req,
                                    @RequestParam(required = false) String pincode) {
        return cartService.applyCoupon(CurrentUser.id(), req.code(), pincode);
    }

    @DeleteMapping("/coupon")
    public CartResponse removeCoupon(@RequestParam(required = false) String pincode) {
        return cartService.removeCoupon(CurrentUser.id(), pincode);
    }
}
