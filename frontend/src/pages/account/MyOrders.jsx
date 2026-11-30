import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { orderApi } from '../../api/services';
import { errorMessage } from '../../api/client';
import { EmptyState, ErrorState, PageLoader, Pagination, StatusBadge } from '../../components/ui';
import { formatDate, formatDateTime, money } from '../../utils/format';

export default function MyOrders() {
  const [page, setPage] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const load = () => {
    setError('');
    setResult(null);
    orderApi.mine(page, 10).then(setResult).catch((e) => setError(errorMessage(e)));
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    load();
  }, [page]);

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!result) return <PageLoader label="Loading your orders..." />;

  return (
    <div>
      <h1 className="mb-4 text-xl font-extrabold">My orders</h1>
      {result.content.length === 0 ? (
        <EmptyState icon="📦" title="No orders yet" message="Your natural shopping journey starts here."
          action={<Link to="/products" className="btn-primary">Shop now</Link>} />
      ) : (
        <div className="space-y-3">
          {result.content.map((o) => (
            <Link key={o.id} to={`/account/orders/${o.orderNumber}`} className="card flex items-center gap-4 p-4 transition hover:shadow-md">
              <div className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-leaf-50 text-2xl sm:flex">🧺</div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-bold">#{o.orderNumber}</p>
                  <StatusBadge status={o.status} />
                  {o.paymentStatus !== 'PAID' && <StatusBadge status={o.paymentStatus} />}
                </div>
                <p className="mt-0.5 truncate text-sm text-earth-500">
                  {o.firstItemName}{o.itemCount > 1 ? ` + more (${o.itemCount} items)` : ''}
                </p>
                <p className="text-xs text-earth-400">
                  Placed {formatDateTime(o.createdAt)} · Delivery {formatDate(o.deliveryDate, { day: 'numeric', month: 'short' })}, {o.slotLabel}
                </p>
              </div>
              <div className="text-right">
                <p className="font-bold">{money(o.total)}</p>
                <ChevronRight className="ml-auto mt-1 h-4 w-4 text-earth-400" />
              </div>
            </Link>
          ))}
          <Pagination page={result.page} totalPages={result.totalPages} onChange={setPage} />
        </div>
      )}
    </div>
  );
}
