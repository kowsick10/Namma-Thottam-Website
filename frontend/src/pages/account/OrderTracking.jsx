import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import { orderApi } from '../../api/services';
import { errorMessage } from '../../api/client';
import { useRazorpay } from '../../hooks/useRazorpay';
import OrderTimeline from '../../components/OrderTimeline';
import DeliveryTracking from '../../components/DeliveryTracking';
import ProductImage from '../../components/ProductImage';
import { ErrorState, Modal, PageLoader, Spinner, StatusBadge } from '../../components/ui';
import { formatDate, formatDateTime, money, statusLabel } from '../../utils/format';

/** Order details + live tracking (auto-refreshes every 30 s while the order is active). */
export default function OrderTracking() {
  const { orderNumber } = useParams();
  const navigate = useNavigate();
  const payWithRazorpay = useRazorpay();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () => orderApi.get(orderNumber).then((o) => { setOrder(o); setError(''); }).catch((e) => setError(errorMessage(e))),
    [orderNumber],
  );

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!order || ['DELIVERED', 'CANCELLED'].includes(order.status)) return undefined;
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [order, load]);

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!order) return <PageLoader label="Fetching order details..." />;

  const cancel = async () => {
    setBusy(true);
    try {
      setOrder(await orderApi.cancel(order.orderNumber, reason));
      toast.success('Order cancelled');
      setCancelOpen(false);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const retryPayment = async () => {
    setBusy(true);
    try {
      const result = await payWithRazorpay(order.orderNumber);
      if (result.status === 'success') navigate(`/payment/success?order=${order.orderNumber}`);
      else toast.error(result.status === 'dismissed' ? 'Payment cancelled' : result.reason);
      load();
    } catch (e) {
      toast.error(errorMessage(e, e.message));
    } finally {
      setBusy(false);
    }
  };

  const a = order.shippingAddress;

  return (
    <div className="space-y-4">
      <Link to="/account/orders" className="inline-flex items-center gap-1 text-sm font-semibold text-leaf-700"><ArrowLeft className="h-4 w-4" /> All orders</Link>

      <div className="card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-extrabold">Order #{order.orderNumber}</h1>
            <p className="text-sm text-earth-500">Placed on {formatDateTime(order.createdAt)}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={order.status} />
            <button className="btn-ghost px-2 py-1.5" onClick={load} aria-label="Refresh"><RefreshCw className="h-4 w-4" /></button>
          </div>
        </div>

        <div className="mt-4 grid gap-3 rounded-2xl bg-leaf-50 p-4 text-sm sm:grid-cols-3">
          <div><p className="label">Delivery</p><p className="font-semibold">{order.sameDay ? '⚡ Same day · ' : ''}{formatDate(order.deliveryDate)}</p><p>{order.slotLabel}</p></div>
          <div><p className="label">Payment</p><p className="font-semibold">{statusLabel(order.paymentMethod)}</p><StatusBadge status={order.paymentStatus} /></div>
          <div><p className="label">Amount</p><p className="text-lg font-extrabold">{money(order.total)}</p></div>
        </div>

        {(order.paymentRetryAllowed || order.cancellable) && (
          <div className="mt-4 flex flex-wrap gap-2">
            {order.paymentRetryAllowed && (
              <button className="btn-primary" onClick={retryPayment} disabled={busy}>{busy && <Spinner className="h-4 w-4 text-white" />} Complete payment</button>
            )}
            {order.cancellable && <button className="btn-outline border-red-300 text-red-600 hover:bg-red-50" onClick={() => setCancelOpen(true)}>Cancel order</button>}
          </div>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <DeliveryTracking order={order} />
          <div className="card p-5">
            <h2 className="mb-4 font-bold">Track order</h2>
            <OrderTimeline order={order} />
          </div>
        </div>

        <div className="space-y-4">
          <div className="card p-5">
            <h2 className="mb-3 font-bold">Items ({order.items.length})</h2>
            <div className="space-y-3">
              {order.items.map((i, idx) => (
                <div key={idx} className="flex items-center gap-3 text-sm">
                  <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl"><ProductImage src={i.imageUrl} name={i.productName} emojiSize="text-xl" /></div>
                  <div className="min-w-0 flex-1">
                    {i.productSlug ? <Link to={`/product/${i.productSlug}`} className="font-semibold hover:text-leaf-700">{i.productName}</Link> : <p className="font-semibold">{i.productName}</p>}
                    <p className="text-xs text-earth-400">{i.unitLabel} · {money(i.unitPrice)} × {i.quantity}</p>
                  </div>
                  <b>{money(i.lineTotal)}</b>
                </div>
              ))}
            </div>
            <div className="mt-4 space-y-1 border-t border-earth-100 pt-3 text-sm">
              <div className="flex justify-between"><span>Subtotal</span><span>{money(order.subtotal)}</span></div>
              {Number(order.discount) > 0 && <div className="flex justify-between text-leaf-700"><span>Coupon ({order.couponCode})</span><span>- {money(order.discount)}</span></div>}
              <div className="flex justify-between"><span>Delivery</span><span>{Number(order.deliveryCharge) === 0 ? 'FREE' : money(order.deliveryCharge)}</span></div>
              <div className="flex justify-between pt-1 text-base font-extrabold"><span>Total</span><span>{money(order.total)}</span></div>
            </div>
          </div>

          <div className="card p-5 text-sm">
            <h2 className="mb-2 font-bold">Delivery address</h2>
            <p className="font-semibold">{a.name} · {a.phone}</p>
            <p className="text-earth-500">{[a.line1, a.line2, a.landmark, a.city, a.district, a.state].filter(Boolean).join(', ')} - {a.pincode}</p>
            {order.notes && <p className="mt-2 text-earth-600"><b>Note:</b> {order.notes}</p>}
          </div>
        </div>
      </div>

      <Modal open={cancelOpen} onClose={() => setCancelOpen(false)} title="Cancel this order?"
        footer={<div className="flex justify-end gap-2"><button className="btn-ghost" onClick={() => setCancelOpen(false)}>Keep order</button><button className="btn-danger" onClick={cancel} disabled={busy}>{busy && <Spinner className="h-4 w-4 text-white" />} Cancel order</button></div>}>
        <p className="text-sm text-earth-600">
          {order.paymentStatus === 'PAID' ? `You paid ${money(order.total)} online. The full amount will be refunded to your original payment method in 5-7 working days.` : 'No payment will be collected for this order.'}
        </p>
        <textarea className="input mt-3" rows={3} maxLength={200} placeholder="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)} />
      </Modal>
    </div>
  );
}
