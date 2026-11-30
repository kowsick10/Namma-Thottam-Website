package com.nammathottam.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

public final class AdminDtos {

    private AdminDtos() {
    }

    public record SalesPoint(LocalDate date, long orders, BigDecimal revenue) {
    }

    public record TopProduct(String name, long quantity, BigDecimal revenue) {
    }

    public record CategorySales(String category, long quantity, BigDecimal revenue) {
    }

    public record DashboardResponse(long totalCustomers,
                                    long totalProducts,
                                    long totalOrders,
                                    BigDecimal totalSales,
                                    long pendingOrders,
                                    long lowStockCount,
                                    Map<String, Long> ordersByStatus,
                                    List<SalesPoint> salesTrend,
                                    List<TopProduct> topProducts,
                                    List<OrderDtos.OrderSummaryResponse> recentOrders) {
    }

    public record SalesReportResponse(LocalDate from,
                                      LocalDate to,
                                      long totalOrders,
                                      BigDecimal grossRevenue,
                                      BigDecimal paidRevenue,
                                      BigDecimal totalDiscount,
                                      BigDecimal averageOrderValue,
                                      List<SalesPoint> daily,
                                      List<TopProduct> topProducts,
                                      List<CategorySales> byCategory,
                                      Map<String, BigDecimal> byPaymentMethod) {
    }
}
