package com.nammathottam.service;

import com.nammathottam.dto.AdminDtos.*;
import com.nammathottam.entity.*;
import com.nammathottam.exception.BadRequestException;
import com.nammathottam.repository.InventoryRepository;
import com.nammathottam.repository.OrderRepository;
import com.nammathottam.repository.ProductRepository;
import com.nammathottam.repository.UserRepository;
import com.nammathottam.util.DtoMapper;
import com.nammathottam.util.MoneyUtil;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
public class AdminService {

    private static final int TREND_DAYS = 14;

    private final UserRepository userRepository;
    private final ProductRepository productRepository;
    private final OrderRepository orderRepository;
    private final InventoryRepository inventoryRepository;
    private final Clock clock;

    public AdminService(UserRepository userRepository, ProductRepository productRepository,
                        OrderRepository orderRepository, InventoryRepository inventoryRepository, Clock clock) {
        this.userRepository = userRepository;
        this.productRepository = productRepository;
        this.orderRepository = orderRepository;
        this.inventoryRepository = inventoryRepository;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public DashboardResponse dashboard() {
        Map<String, Long> byStatus = new LinkedHashMap<>();
        for (OrderStatus s : OrderStatus.values()) {
            byStatus.put(s.name(), orderRepository.countByStatus(s));
        }
        LocalDate today = LocalDate.now(clock);
        LocalDate from = today.minusDays(TREND_DAYS - 1L);
        List<Order> recent = orderRepository.findForReport(from.atStartOfDay(), today.plusDays(1).atStartOfDay(),
                OrderStatus.CANCELLED);
        return new DashboardResponse(
                userRepository.countByRole(RoleName.ROLE_CUSTOMER),
                productRepository.countByActiveTrue(),
                orderRepository.count(),
                MoneyUtil.scale(orderRepository.totalPaidSales(OrderStatus.CANCELLED, PaymentStatus.PAID)),
                byStatus.get(OrderStatus.PLACED.name()) + byStatus.get(OrderStatus.CONFIRMED.name())
                        + byStatus.get(OrderStatus.PACKED.name()),
                inventoryRepository.countLowStock(),
                byStatus,
                daily(recent, from, today),
                topProducts(recent, 5),
                orderRepository.findTop8ByOrderByCreatedAtDesc().stream().map(DtoMapper::toOrderSummary).toList());
    }

    @Transactional(readOnly = true)
    public SalesReportResponse salesReport(LocalDate from, LocalDate to) {
        if (to.isBefore(from)) {
            throw new BadRequestException("'To' date must be on or after 'From' date");
        }
        if (ChronoUnit.DAYS.between(from, to) > 366) {
            throw new BadRequestException("Reports can cover at most one year");
        }
        List<Order> orders = orderRepository.findForReport(from.atStartOfDay(), to.plusDays(1).atStartOfDay(),
                OrderStatus.CANCELLED);
        BigDecimal gross = sum(orders.stream().map(Order::getTotal).toList());
        BigDecimal paid = sum(orders.stream().filter(o -> o.getPaymentStatus() == PaymentStatus.PAID)
                .map(Order::getTotal).toList());
        BigDecimal discount = sum(orders.stream().map(Order::getDiscount).toList());
        BigDecimal aov = orders.isEmpty() ? BigDecimal.ZERO
                : gross.divide(BigDecimal.valueOf(orders.size()), 2, RoundingMode.HALF_UP);

        Map<String, BigDecimal> byMethod = new LinkedHashMap<>();
        for (PaymentMethod m : PaymentMethod.values()) {
            byMethod.put(m.name(), sum(orders.stream().filter(o -> o.getPaymentMethod() == m)
                    .map(Order::getTotal).toList()));
        }

        Map<String, long[]> catQty = new TreeMap<>();
        Map<String, BigDecimal> catRevenue = new TreeMap<>();
        for (Order o : orders) {
            for (OrderItem item : o.getItems()) {
                String category = item.getProduct() == null ? "Others" : item.getProduct().getCategory().getName();
                catQty.computeIfAbsent(category, k -> new long[1])[0] += item.getQuantity();
                catRevenue.merge(category, item.getLineTotal(), BigDecimal::add);
            }
        }
        List<CategorySales> byCategory = catRevenue.entrySet().stream()
                .map(e -> new CategorySales(e.getKey(), catQty.get(e.getKey())[0], MoneyUtil.scale(e.getValue())))
                .sorted(Comparator.comparing(CategorySales::revenue).reversed())
                .toList();

        return new SalesReportResponse(from, to, orders.size(), gross, paid, discount, aov,
                daily(orders, from, to), topProducts(orders, 10), byCategory, byMethod);
    }

    private static List<SalesPoint> daily(List<Order> orders, LocalDate from, LocalDate to) {
        Map<LocalDate, long[]> counts = new TreeMap<>();
        Map<LocalDate, BigDecimal> revenue = new TreeMap<>();
        for (LocalDate d = from; !d.isAfter(to); d = d.plusDays(1)) {
            counts.put(d, new long[1]);
            revenue.put(d, BigDecimal.ZERO);
        }
        for (Order o : orders) {
            LocalDate d = o.getCreatedAt().toLocalDate();
            if (counts.containsKey(d)) {
                counts.get(d)[0]++;
                revenue.merge(d, o.getTotal(), BigDecimal::add);
            }
        }
        return counts.keySet().stream()
                .map(d -> new SalesPoint(d, counts.get(d)[0], MoneyUtil.scale(revenue.get(d))))
                .toList();
    }

    private static List<TopProduct> topProducts(List<Order> orders, int limit) {
        Map<String, long[]> qty = new HashMap<>();
        Map<String, BigDecimal> revenue = new HashMap<>();
        for (Order o : orders) {
            for (OrderItem item : o.getItems()) {
                qty.computeIfAbsent(item.getProductName(), k -> new long[1])[0] += item.getQuantity();
                revenue.merge(item.getProductName(), item.getLineTotal(), BigDecimal::add);
            }
        }
        return qty.entrySet().stream()
                .sorted((a, b) -> Long.compare(b.getValue()[0], a.getValue()[0]))
                .limit(limit)
                .map(e -> new TopProduct(e.getKey(), e.getValue()[0], MoneyUtil.scale(revenue.get(e.getKey()))))
                .toList();
    }

    private static BigDecimal sum(List<BigDecimal> values) {
        return MoneyUtil.scale(values.stream().filter(Objects::nonNull).reduce(BigDecimal.ZERO, BigDecimal::add));
    }
}
