import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { orderApi } from '../api/services';
import { PageLoader, StatusBadge } from '../components/ui';
import { formatDate, money, statusLabel } from '../utils/format';

export default function PaymentSuccess() {
  const [params] = useSearchParams();
  const orderNumber = params.get('order');
  const [order, setOrder] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (orderNumber) orderApi.get(orderNumber).then(setOrder).catch(() => setError(true));
  }, [orderNumber]);

  if (!orderNumber || error) {
    return (
      <div className="container-nt py-16 text-center">
        <p className="text-earth-500">We could not find that order.</p>
        <Link to="/account/orders" className="btn-primary mt-4">My orders</Link>
      </div>
    );
  }
  if (!order) return <PageLoader label="Confirming your order..." />;

  return (
    <div className="container-nt flex justify-center py-10">
      <div className="card w-full max-w-lg p-8 text-center">
        <CheckCircle2 className="mx-auto h-20 w-20 text-leaf-600" />
        <h1 className="mt-4 text-2xl font-extrabold">
          {order.paymentMethod === 'COD' ? 'Order placed successfully!' : 'Payment successful!'}
        </h1>
        <p className="mt-1 text-sm text-earth-500">Thank you for choosing natural. Nandri! 🙏</p>

        <div className="mt-6 space-y-2 rounded-2xl bg-leaf-50 p-4 text-left text-sm">
          <div className="flex justify-between"><span>Order number</span><b>{order.orderNumber}</b></div>
          <div className="flex justify-between"><span>Amount</span><b>{money(order.total)}</b></div>
          <div className="flex justify-between"><span>Payment</span><span>{statusLabel(order.paymentMethod)} · <StatusBadge status={order.paymentStatus} /></span></div>
          <div className="flex justify-between"><span>Status</span><StatusBadge status={order.status} /></div>
          <div className="flex justify-between">
            <span>Delivery</span>
            <b>{order.sameDay ? 'Today' : formatDate(order.deliveryDate)}, {order.slotLabel}</b>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Link to={`/account/orders/${order.orderNumber}`} className="btn-primary">Track order</Link>
          <Link to="/" className="btn-outline">Continue shopping</Link>
        </div>
      </div>
    </div>
  );
}
