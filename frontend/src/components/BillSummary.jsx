import { money } from '../utils/format';

/** Price breakdown shared by the cart and checkout pages. */
export default function BillSummary({ cart, deliveryPending = false }) {
  if (!cart) return null;
  const Row = ({ label, value, className = '' }) => (
    <div className={`flex justify-between py-1 text-sm ${className}`}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
  return (
    <div>
      <Row label="Items total (MRP)" value={money(cart.mrpTotal)} className="text-earth-600" />
      {Number(cart.savings) > 0 && <Row label="Product discount" value={`- ${money(cart.savings)}`} className="text-leaf-700" />}
      <Row label="Subtotal" value={money(cart.subtotal)} />
      {Number(cart.discount) > 0 && <Row label={`Coupon (${cart.couponCode})`} value={`- ${money(cart.discount)}`} className="text-leaf-700" />}
      <Row
        label="Delivery charge"
        value={
          cart.deliveryCharge === null || cart.deliveryCharge === undefined
            ? deliveryPending ? 'Select address' : 'At checkout'
            : Number(cart.deliveryCharge) === 0 ? <span className="font-semibold text-leaf-700">FREE</span> : money(cart.deliveryCharge)
        }
      />
      <div className="mt-2 flex justify-between border-t border-dashed border-earth-200 pt-3 text-base font-extrabold">
        <span>To pay</span>
        <span>{money(cart.total)}</span>
      </div>
      {Number(cart.savings) + Number(cart.discount || 0) > 0 && (
        <p className="mt-2 rounded-lg bg-leaf-50 px-3 py-1.5 text-center text-xs font-semibold text-leaf-700">
          You save {money(Number(cart.savings) + Number(cart.discount || 0))} on this order 🎉
        </p>
      )}
    </div>
  );
}
