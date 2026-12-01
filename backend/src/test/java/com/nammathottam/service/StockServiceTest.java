package com.nammathottam.service;

import com.nammathottam.entity.*;
import com.nammathottam.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class StockServiceTest {

    private static final LocalDate TODAY = LocalDate.of(2026, 1, 10);

    private InventoryBatchRepository batchRepository;
    private OrderItemBatchRepository orderItemBatchRepository;
    private StockMovementRepository movementRepository;
    private StockService service;
    private Product product;
    private Order order;

    @BeforeEach
    void setUp() {
        batchRepository = mock(InventoryBatchRepository.class);
        orderItemBatchRepository = mock(OrderItemBatchRepository.class);
        movementRepository = mock(StockMovementRepository.class);
        service = new StockService(mock(InventoryRepository.class), batchRepository, orderItemBatchRepository,
                movementRepository, mock(ProductRepository.class), mock(UserRepository.class),
                TestFixtures.clockAt(TODAY.atTime(10, 0)));

        product = TestFixtures.product(5, "Cow Ghee", "650.00", null, 20);
        order = new Order();
        order.setId(77L);
        order.setOrderNumber("NT260110000077");
        OrderItem item = new OrderItem();
        item.setProduct(product);
        item.setProductName(product.getName());
        item.setQuantity(4);
        order.addItem(item);
    }

    private InventoryBatch batch(long id, String code, int remaining, LocalDate expiry) {
        InventoryBatch b = new InventoryBatch();
        b.setId(id);
        b.setProduct(product);
        b.setBatchCode(code);
        b.setQuantityReceived(remaining);
        b.setQuantityRemaining(remaining);
        b.setExpiryDate(expiry);
        b.setReceivedAt(LocalDateTime.of(2026, 1, 1, 9, 0));
        return b;
    }

    @Test
    void packingDrawsEarliestExpiryFirstAndNeverPicksExpiredStock() {
        InventoryBatch expired = batch(1, "EXPIRED", 5, TODAY.minusDays(1));
        InventoryBatch soon = batch(2, "SOON", 3, TODAY.plusDays(2));
        InventoryBatch later = batch(3, "LATER", 5, TODAY.plusDays(20));
        when(orderItemBatchRepository.existsByOrderItemOrderId(77L)).thenReturn(false);
        when(batchRepository.lockFefo(5L)).thenReturn(List.of(expired, soon, later));

        service.consumeForOrder(order);

        assertThat(expired.getQuantityRemaining()).isEqualTo(5);
        assertThat(soon.getQuantityRemaining()).isZero();
        assertThat(later.getQuantityRemaining()).isEqualTo(4);
        ArgumentCaptor<OrderItemBatch> taken = ArgumentCaptor.forClass(OrderItemBatch.class);
        verify(orderItemBatchRepository, times(2)).save(taken.capture());
        assertThat(taken.getAllValues()).extracting(t -> t.getBatch().getBatchCode(), OrderItemBatch::getQuantity)
                .containsExactly(org.assertj.core.groups.Tuple.tuple("SOON", 3), org.assertj.core.groups.Tuple.tuple("LATER", 1));
    }

    @Test
    void unitsBeyondBatchStockAreRecordedAsUntracked() {
        when(batchRepository.lockFefo(5L)).thenReturn(List.of(batch(2, "ONLY", 1, null)));

        service.consumeForOrder(order);

        ArgumentCaptor<StockMovement> moves = ArgumentCaptor.forClass(StockMovement.class);
        verify(movementRepository, times(2)).save(moves.capture());
        assertThat(moves.getAllValues()).extracting(StockMovement::getQuantity).containsExactly(-1, -3);
        assertThat(moves.getAllValues().get(1).getBatch()).isNull();
    }

    @Test
    void packingTwiceDoesNotDrawStockAgain() {
        when(orderItemBatchRepository.existsByOrderItemOrderId(77L)).thenReturn(true);

        service.consumeForOrder(order);

        verify(batchRepository, never()).lockFefo(any());
    }

    @Test
    void cancellationReturnsUnitsToTheirBatches() {
        InventoryBatch soon = batch(2, "SOON", 0, TODAY.plusDays(2));
        OrderItemBatch taken = new OrderItemBatch(order.getItems().get(0), soon, 3);
        when(orderItemBatchRepository.findByOrderId(77L)).thenReturn(List.of(taken));
        when(batchRepository.lockById(2L)).thenReturn(java.util.Optional.of(soon));

        service.restoreForOrder(order);

        assertThat(soon.getQuantityRemaining()).isEqualTo(3);
        verify(orderItemBatchRepository).deleteAll(List.of(taken));
    }
}
