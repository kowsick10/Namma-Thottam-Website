import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { userApi } from '../../api/services';
import { errorMessage } from '../../api/client';
import { EmptyState, ErrorState, PageLoader, StatusBadge } from '../../components/ui';
import { formatDateTime, money, statusLabel } from '../../utils/format';

export default function PaymentHistory() {
  const [list, setList] = useState(null);
  const [error, setError] = useState('');

  const load = () => userApi.payments().then(setList).catch((e) => setError(errorMessage(e)));
  useEffect(() => {
    load();
  }, []);

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!list) return <PageLoader />;

  return (
    <div>
      <h1 className="mb-4 text-xl font-extrabold">Payment history</h1>
      {list.length === 0 ? (
        <EmptyState icon="💳" title="No payments yet" />
      ) : (
        <div className="card overflow-x-auto">
          <table className="table-nt">
            <thead>
              <tr><th>Date</th><th>Order</th><th>Method</th><th>Amount</th><th>Status</th><th>Reference</th></tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id}>
                  <td className="whitespace-nowrap">{formatDateTime(p.createdAt)}</td>
                  <td><Link to={`/account/orders/${p.orderNumber}`} className="font-semibold text-leaf-700">{p.orderNumber}</Link></td>
                  <td>{statusLabel(p.method)}</td>
                  <td className="font-semibold">{money(p.amount)}</td>
                  <td><StatusBadge status={p.status} />{p.failureReason && <p className="text-xs text-earth-400">{p.failureReason}</p>}</td>
                  <td className="text-xs text-earth-500">{p.razorpayPaymentId || p.razorpayOrderId || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
