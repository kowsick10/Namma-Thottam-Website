package com.nammathottam.service;

import com.nammathottam.dto.CartDtos.*;
import com.nammathottam.entity.*;
import com.nammathottam.exception.BadRequestException;
import com.nammathottam.exception.ResourceNotFoundException;
import com.nammathottam.repository.CartRepository;
import com.nammathottam.repository.ProductRepository;
import com.nammathottam.repository.UserRepository;
import com.nammathottam.util.DtoMapper;
import com.nammathottam.util.MoneyUtil;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/**
 * Server-side cart for logged-in customers. All prices are recalculated from the database on every
 * read - the client never sends prices.
 */
@Service
public class CartService {

    public static final int MAX_QTY_PER_ITEM = 50;

    /** Result of pricing a cart; shared by the cart API and order placement so both use identical maths. */
    public record Pricing(BigDecimal mrpTotal, BigDecimal subtotal, BigDecimal discount, CouponService.CouponEvaluation coupon,
                          DeliveryZone zone, BigDecimal deliveryCharge, BigDecimal total, List<String> issues) {
    }

    private final CartRepository cartRepository;
    private final ProductRepository productRepository;
    private final UserRepository userRepository;
    private final CouponService couponService;
    private final DeliveryService deliveryService;

    public CartService(CartRepository cartRepository, ProductRepository productRepository,
                       UserRepository userRepository, CouponService couponService, DeliveryService deliveryService) {
        this.cartRepository = cartRepository;
        this.productRepository = productRepository;
        this.userRepository = userRepository;
        this.couponService = couponService;
        this.deliveryService = deliveryService;
    }

    @Transactional
    public CartResponse getCart(Long userId, String pincode) {
        return toResponse(getOrCreate(userId), pincode, null);
    }

    @Transactional
    public CartResponse addItem(Long userId, CartItemRequest req, String pincode) {
        Cart cart = getOrCreate(userId);
        Product product = requireSellable(req.productId());
        Optional<CartItem> existing = findItem(cart, product.getId());
        int newQty = existing.map(CartItem::getQuantity).orElse(0) + req.quantity();
        ensureQuantity(product, newQty);
        if (existing.isPresent()) {
            existing.get().setQuantity(newQty);
        } else {
            cart.getItems().add(new CartItem(cart, product, newQty));
        }
        cartRepository.save(cart);
        return toResponse(cart, pincode, null);
    }

    @Transactional
    public CartResponse updateQuantity(Long userId, Long productId, int quantity, String pincode) {
        Cart cart = getOrCreate(userId);
        CartItem item = findItem(cart, productId)
                .orElseThrow(() -> new ResourceNotFoundException("This item is not in your cart"));
        if (quantity == 0) {
            cart.getItems().remove(item);
        } else {
            ensureQuantity(item.getProduct(), quantity);
            item.setQuantity(quantity);
        }
        cartRepository.save(cart);
        return toResponse(cart, pincode, null);
    }

    @Transactional
    public CartResponse removeItem(Long userId, Long productId, String pincode) {
        Cart cart = getOrCreate(userId);
        cart.getItems().removeIf(i -> i.getProduct().getId().equals(productId));
        cartRepository.save(cart);
        return toResponse(cart, pincode, null);
    }

    @Transactional
    public CartResponse clear(Long userId) {
        Cart cart = getOrCreate(userId);
        cart.getItems().clear();
        cart.setCouponCode(null);
        cartRepository.save(cart);
        return toResponse(cart, null, null);
    }

    /** Merges a guest (browser local-storage) cart into the server cart after login. Invalid lines are skipped. */
    @Transactional
    public CartResponse merge(Long userId, MergeCartRequest req, String pincode) {
        Cart cart = getOrCreate(userId);
        for (CartItemRequest line : req.items()) {
            Optional<Product> product = productRepository.findWithDetailsById(line.productId())
                    .filter(Product::isActive);
            if (product.isEmpty() || product.get().getStockQuantity() <= 0) {
                continue;
            }
            Product p = product.get();
            Optional<CartItem> existing = findItem(cart, p.getId());
            int qty = Math.min(existing.map(CartItem::getQuantity).orElse(0) + line.quantity(),
                    Math.min(MAX_QTY_PER_ITEM, p.getStockQuantity()));
            if (existing.isPresent()) {
                existing.get().setQuantity(qty);
            } else {
                cart.getItems().add(new CartItem(cart, p, qty));
            }
        }
        cartRepository.save(cart);
        return toResponse(cart, pincode, null);
    }

    @Transactional
    public CartResponse applyCoupon(Long userId, String code, String pincode) {
        Cart cart = getOrCreate(userId);
        if (cart.getItems().isEmpty()) {
            throw new BadRequestException("Add items to your cart before applying a coupon");
        }
        BigDecimal subtotal = subtotal(cart);
        CouponService.CouponEvaluation evaluation = couponService.evaluate(code, subtotal);
        if (!evaluation.valid()) {
            throw new BadRequestException(evaluation.message());
        }
        cart.setCouponCode(evaluation.coupon().getCode());
        cartRepository.save(cart);
        return toResponse(cart, pincode, evaluation.message());
    }

    @Transactional
    public CartResponse removeCoupon(Long userId, String pincode) {
        Cart cart = getOrCreate(userId);
        cart.setCouponCode(null);
        cartRepository.save(cart);
        return toResponse(cart, pincode, null);
    }

    // ---------------------------------------------------------------- pricing

    public Cart getOrCreate(Long userId) {
        return cartRepository.findByUserId(userId).orElseGet(() -> {
            Cart cart = new Cart();
            cart.setUser(userRepository.findById(userId)
                    .orElseThrow(() -> ResourceNotFoundException.of("User", userId)));
            return cartRepository.save(cart);
        });
    }

    public Pricing price(Cart cart, String pincode) {
        List<String> issues = new ArrayList<>();
        BigDecimal mrp = BigDecimal.ZERO;
        BigDecimal subtotal = BigDecimal.ZERO;
        for (CartItem item : cart.getItems()) {
            Product p = item.getProduct();
            if (!p.isActive()) {
                issues.add(p.getName() + " is no longer available. Please remove it.");
                continue;
            }
            if (p.getStockQuantity() <= 0) {
                issues.add(p.getName() + " is out of stock. Please remove it.");
                continue;
            }
            if (item.getQuantity() > p.getStockQuantity()) {
                issues.add("Only " + p.getStockQuantity() + " left of " + p.getName() + ". Please reduce the quantity.");
            }
            BigDecimal qty = BigDecimal.valueOf(item.getQuantity());
            mrp = mrp.add(p.getPrice().multiply(qty));
            subtotal = subtotal.add(p.getSellingPrice().multiply(qty));
        }
        subtotal = MoneyUtil.scale(subtotal);
        mrp = MoneyUtil.scale(mrp);

        CouponService.CouponEvaluation coupon = null;
        BigDecimal discount = BigDecimal.ZERO;
        if (cart.getCouponCode() != null) {
            coupon = couponService.evaluate(cart.getCouponCode(), subtotal);
            if (coupon.valid()) {
                discount = coupon.discount();
            }
        }
        BigDecimal afterDiscount = subtotal.subtract(discount);

        DeliveryZone zone = null;
        BigDecimal deliveryCharge = null;
        if (pincode != null && !pincode.isBlank()) {
            zone = deliveryService.findServiceableZone(pincode).orElse(null);
            if (zone == null) {
                issues.add("We do not deliver to PIN code " + pincode + " yet.");
            } else {
                deliveryCharge = DeliveryService.deliveryCharge(zone, afterDiscount);
                if (afterDiscount.compareTo(zone.getMinOrderAmount()) < 0) {
                    issues.add("Minimum order value for " + zone.getAreaName() + " is ₹"
                            + zone.getMinOrderAmount().stripTrailingZeros().toPlainString());
                }
            }
        }
        if (cart.getItems().isEmpty()) {
            issues.add("Your cart is empty.");
        }
        BigDecimal total = MoneyUtil.scale(afterDiscount.add(deliveryCharge == null ? BigDecimal.ZERO : deliveryCharge));
        return new Pricing(mrp, subtotal, MoneyUtil.scale(discount), coupon, zone,
                deliveryCharge == null ? null : MoneyUtil.scale(deliveryCharge), total, issues);
    }

    private CartResponse toResponse(Cart cart, String pincode, String couponMessageOverride) {
        Pricing pricing = price(cart, pincode);
        List<CartItemResponse> items = cart.getItems().stream().map(i -> {
            Product p = i.getProduct();
            BigDecimal line = MoneyUtil.scale(p.getSellingPrice().multiply(BigDecimal.valueOf(i.getQuantity())));
            return new CartItemResponse(p.getId(), p.getName(), p.getSlug(), DtoMapper.primaryImage(p),
                    p.getCategory().getSlug(), DtoMapper.unitLabel(p.getUnitQuantity(), p.getUnit()), p.getPrice(),
                    p.getSellingPrice(), i.getQuantity(), line, p.getStockQuantity(),
                    p.isActive() && p.getStockQuantity() >= i.getQuantity());
        }).toList();
        int count = cart.getItems().stream().mapToInt(CartItem::getQuantity).sum();

        String couponMessage = couponMessageOverride;
        String couponDescription = null;
        if (pricing.coupon() != null) {
            couponMessage = couponMessage != null ? couponMessage : pricing.coupon().message();
            if (pricing.coupon().coupon() != null) {
                couponDescription = pricing.coupon().coupon().getDescription();
            }
        }
        String deliveryMessage = null;
        if (pricing.zone() != null) {
            BigDecimal remaining = pricing.zone().getFreeDeliveryAbove().subtract(pricing.subtotal().subtract(pricing.discount()));
            deliveryMessage = pricing.deliveryCharge().signum() == 0
                    ? "Yay! You get FREE delivery"
                    : "Add ₹" + MoneyUtil.scale(remaining).toPlainString() + " more for FREE delivery";
        }
        boolean checkoutAllowed = pricing.issues().isEmpty() && pincode != null && pricing.zone() != null;
        return new CartResponse(items, count, pricing.mrpTotal(), pricing.subtotal(),
                MoneyUtil.scale(pricing.mrpTotal().subtract(pricing.subtotal())),
                cart.getCouponCode(), couponDescription, couponMessage, pricing.discount(),
                pincode, pricing.deliveryCharge(),
                pricing.zone() == null ? null : pricing.zone().getFreeDeliveryAbove(),
                deliveryMessage, pricing.total(), checkoutAllowed, pricing.issues());
    }

    private BigDecimal subtotal(Cart cart) {
        return MoneyUtil.scale(cart.getItems().stream()
                .filter(i -> i.getProduct().isActive())
                .map(i -> i.getProduct().getSellingPrice().multiply(BigDecimal.valueOf(i.getQuantity())))
                .reduce(BigDecimal.ZERO, BigDecimal::add));
    }

    private Product requireSellable(Long productId) {
        Product p = productRepository.findWithDetailsById(productId)
                .orElseThrow(() -> ResourceNotFoundException.of("Product", productId));
        if (!p.isActive()) {
            throw new BadRequestException(p.getName() + " is no longer available");
        }
        return p;
    }

    private static void ensureQuantity(Product product, int quantity) {
        if (quantity > MAX_QTY_PER_ITEM) {
            throw new BadRequestException("You can add at most " + MAX_QTY_PER_ITEM + " of an item");
        }
        if (product.getStockQuantity() <= 0) {
            throw new BadRequestException(product.getName() + " is out of stock");
        }
        if (quantity > product.getStockQuantity()) {
            throw new BadRequestException("Only " + product.getStockQuantity() + " left of " + product.getName());
        }
    }

    private static Optional<CartItem> findItem(Cart cart, Long productId) {
        return cart.getItems().stream().filter(i -> i.getProduct().getId().equals(productId)).findFirst();
    }
}
