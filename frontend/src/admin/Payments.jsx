import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { adminApi } from '../api/services';
import { errorMessage } from '../api/client';
import { PageLoader, Pagination, StatusBadge } from '../components/ui';
import { formatDateTime, money, statusLabel } from '../utils/format';
import { AdminPageHeader } from './AdminLayout';

const STATUSES = ['', 'PENDING', 'PAID', 'FAILED', 'CANCELLED', 'REFUND_PENDING', 'REFUNDED'];

export default function Payments() {
  const [filters, setFilters] = useState({ status: '', page: 0 });
  const [result, setResult] = useState(null);

  const load = useCallback(() => {
    adminApi.payments({ status: filters.status || undefined, page: filters.page, size: 25 }).then(setResult).catch((e) => toast.error(errorMessage(e)));
  }, [filters]);
  useEffect(() => {
    load();
  }, [load]);

  return (
    <div>
      <AdminPageHeader title="Payment transactions" subtitle="Every payment attempt, including Razorpay ids for reconciliation" />
      <div className="no-scrollbar mb-4 flex gap-2 overflow-x-auto">
        {STATUSES.map((s) => (
          <button key={s || 'all'} onClick={() => setFilters({ status: s, page: 0 })}
            className={`whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-semibold ${filters.status === s ? 'bg-leaf-600 text-white' : 'bg-white text-earth-600 ring-1 ring-earth-100'}`}>
            {s ? statusLabel(s) : 'All'}
          </button>
        ))}
      </div>
      {!result ? <PageLoader /> : (
        <div className="card overflow-x-auto">
          <table className="table-nt">
            <thead><tr><th>Date</th><th>Order</th><th>Customer</th><th>Method</th><th>Amount</th><th>Status</th><th>Razorpay order</th><th>Razorpay payment</th></tr></thead>
            <tbody>
              {result.content.map((p) => (
                <tr key={p.id}>
                  <td className="whitespace-nowrap text-xs">{formatDateTime(p.createdAt)}</td>
                  <td><Link to={`/admin/orders?q=${p.orderNumber}`} className="font-semibold text-leaf-700">{p.orderNumber}</Link></td>
                  <td>{p.customerName}</td>
                  <td>{p.method}</td>
                  <td className="font-semibold">{money(p.amount)}</td>
                  <td><StatusBadge status={p.status} />{p.failureReason && <p className="max-w-[180px] truncate text-xs text-earth-400" title={p.failureReason}>{p.failureReason}</p>}</td>
                  <td className="text-xs text-earth-500">{p.razorpayOrderId || '—'}</td>
                  <td className="text-xs text-earth-500">{p.razorpayPaymentId || '—'}</td>
                </tr>
              ))}
              {result.content.length === 0 && <tr><td colSpan={8} className="py-10 text-center text-earth-400">No transactions</td></tr>}
            </tbody>
          </table>
          <div className="pb-3"><Pagination page={result.page} totalPages={result.totalPages} onChange={(page) => setFilters({ ...filters, page })} /></div>
        </div>
      )}
    </div>
  );
}
