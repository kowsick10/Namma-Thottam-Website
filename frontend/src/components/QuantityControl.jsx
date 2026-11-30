import { Minus, Plus } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { Spinner } from './ui';

/** Blinkit-style "ADD" button that turns into a - qty + stepper once the item is in the cart. */
export default function QuantityControl({ product, size = 'sm', fullWidth = false }) {
  const { quantities, busyIds, setQuantity } = useCart();
  const id = product.id ?? product.productId;
  const qty = quantities[id] || 0;
  const busy = !!busyIds[id];
  const outOfStock = product.inStock === false || product.stockQuantity === 0;

  const h = size === 'lg' ? 'h-11 text-base' : 'h-9 text-sm';
  const w = fullWidth ? 'w-full' : 'w-24';

  if (outOfStock && qty === 0) {
    return (
      <button disabled className={`${h} ${w} rounded-xl border border-earth-200 bg-earth-50 font-semibold text-earth-400`}>
        Sold out
      </button>
    );
  }

  if (qty === 0) {
    return (
      <button
        onClick={() => setQuantity(product, 1)}
        disabled={busy}
        className={`${h} ${w} rounded-xl border border-leaf-600 bg-leaf-50 font-bold text-leaf-700 transition hover:bg-leaf-600 hover:text-white`}
      >
        {busy ? <Spinner className="mx-auto h-4 w-4" /> : 'ADD'}
      </button>
    );
  }

  return (
    <div className={`${h} ${w} flex items-center justify-between rounded-xl bg-leaf-600 font-bold text-white`}>
      <button
        className="flex h-full w-8 items-center justify-center rounded-l-xl hover:bg-leaf-700"
        onClick={() => setQuantity(product, qty - 1)}
        disabled={busy}
        aria-label="Decrease quantity"
      >
        <Minus className="h-4 w-4" />
      </button>
      <span className="min-w-6 text-center">{busy ? <Spinner className="h-4 w-4 text-white" /> : qty}</span>
      <button
        className="flex h-full w-8 items-center justify-center rounded-r-xl hover:bg-leaf-700"
        onClick={() => setQuantity(product, qty + 1)}
        disabled={busy}
        aria-label="Increase quantity"
      >
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}
