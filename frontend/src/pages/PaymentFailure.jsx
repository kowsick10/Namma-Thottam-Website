import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { XCircle } from 'lucide-react';
import { orderApi } from '../api/services';
import { errorMessage } from '../api/client';
import { useRazorpay } from '../hooks/useRazorpay';
import { PageLoader, Spinner } from '../components/ui';
import { money } from '../utils/format';

export default function PaymentFailure() {
  const [params] = useSearchParams();
  const orderNumber = params.get('order');
  const reason = params.get('reason');
  const navigate = useNavigate();
  const payWithRazorpay = useRazorpay();
  const [order, setOrder] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (orderNumber) orderApi.get(orderNumber).then(setOrder).catch(() => setOrder(false));
  }, [orderNumber]);

  if (orderNumber && order === null) return <PageLoader />;

  const retry = async () => {
    setBusy(true);
    try {
      const result = await payWithRazorpay(orderNumber);
      if (result.status === 'success') navigate(`/payment/success?order=${orderNumber}`, { replace: true });
      else {
        toast.error(result.status === 'dismissed' ? 'Payment cancelled' : result.reason);
        setOrder(await orderApi.get(orderNumber));
      }
    } catch (e) {
      toast.error(errorMessage(e, e.message));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container-nt flex justify-center py-10">
      <div className="card w-full max-w-lg p-8 text-center">
        <XCircle className="mx-auto h-20 w-20 text-red-500" />
        <h1 className="mt-4 text-2xl font-extrabold">Payment not completed</h1>
        <p className="mt-2 text-sm text-earth-500">{reason || 'Your payment could not be completed.'}</p>
        {order && (
          <p className="mt-4 rounded-2xl bg-earth-50 p-3 text-sm">
            Order <b>{order.orderNumber}</b> for <b>{money(order.total)}</b> is saved. If money was debited, it will be
            confirmed automatically or refunded within 5-7 working days.
            {order.paymentRetryAllowed && ' Unpaid orders are cancelled automatically after 30 minutes.'}
          </p>
        )}
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          {order?.paymentRetryAllowed && (
            <button className="btn-primary" onClick={retry} disabled={busy}>
              {busy && <Spinner className="h-4 w-4 text-white" />} Retry payment
            </button>
          )}
          {order && <Link to={`/account/orders/${order.orderNumber}`} className="btn-outline">View order</Link>}
          <Link to="/cart" className="btn-ghost">Back to cart</Link>
        </div>
      </div>
    </div>
  );
}
