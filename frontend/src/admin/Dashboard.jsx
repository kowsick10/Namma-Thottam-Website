import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, IndianRupee, Package, ShoppingBag, Users } from 'lucide-react';
import { adminApi } from '../api/services';
import { errorMessage } from '../api/client';
import { ErrorState, PageLoader, StatusBadge } from '../components/ui';
import { money, formatDateTime, statusLabel } from '../utils/format';
import { AdminPageHeader } from './AdminLayout';
import { RevenueTrend, SimpleBars, StatCard } from './charts';

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setError('');
    adminApi.dashboard().then(setData).catch((e) => setError(errorMessage(e)));
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return <PageLoader label="Loading dashboard..." />;

  const statusRows = Object.entries(data.ordersByStatus).map(([status, count]) => ({ status: statusLabel(status), count }));

  return (
    <div>
      <AdminPageHeader title="Dashboard" subtitle="Overview of your store" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total sales (paid)" value={money(data.totalSales)} icon={IndianRupee} />
        <StatCard label="Total orders" value={data.totalOrders} icon={ShoppingBag} tone="earth" hint={`${data.pendingOrders} to process`} />
        <StatCard label="Customers" value={data.totalCustomers} icon={Users} tone="sun" />
        <StatCard label="Active products" value={data.totalProducts} icon={Package} tone="leaf" />
      </div>

      {data.lowStockCount > 0 && (
        <Link to="/admin/inventory?lowOnly=true" className="mt-4 flex items-center gap-2 rounded-2xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">
          <AlertTriangle className="h-4 w-4" /> {data.lowStockCount} product{data.lowStockCount > 1 ? 's are' : ' is'} low on stock - review inventory →
        </Link>
      )}

      <div className="mt-5 grid gap-4 xl:grid-cols-3">
        <div className="card p-4 xl:col-span-2">
          <h2 className="font-bold">Revenue - last 14 days</h2>
          <p className="mb-3 text-xs text-earth-400">Excludes cancelled orders</p>
          <RevenueTrend data={data.salesTrend} />
        </div>
        <div className="card p-4">
          <h2 className="mb-3 font-bold">Orders by status</h2>
          <SimpleBars data={statusRows} xKey="status" yKey="count" horizontal height={260} />
        </div>
      </div>

      <div className="mt-5 grid gap-4 xl:grid-cols-3">
        <div className="card overflow-hidden xl:col-span-2">
          <div className="flex items-center justify-between p-4">
            <h2 className="font-bold">Recent orders</h2>
            <Link to="/admin/orders" className="text-sm font-semibold text-leaf-700">View all</Link>
          </div>
          <div className="overflow-x-auto">
            <table className="table-nt">
              <thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Status</th><th>Payment</th><th>Placed</th></tr></thead>
              <tbody>
                {data.recentOrders.map((o) => (
                  <tr key={o.id}>
                    <td><Link to={`/admin/orders?open=${o.id}`} className="font-semibold text-leaf-700">{o.orderNumber}</Link></td>
                    <td>{o.customerName}<p className="text-xs text-earth-400">{o.pincode}</p></td>
                    <td className="font-semibold">{money(o.total)}</td>
                    <td><StatusBadge status={o.status} /></td>
                    <td><StatusBadge status={o.paymentStatus} /></td>
                    <td className="whitespace-nowrap text-xs">{formatDateTime(o.createdAt)}</td>
                  </tr>
                ))}
                {data.recentOrders.length === 0 && <tr><td colSpan={6} className="py-8 text-center text-earth-400">No orders yet</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
        <div className="card p-4">
          <h2 className="mb-3 font-bold">Top products (14 days)</h2>
          {data.topProducts.length === 0 ? <p className="text-sm text-earth-400">No sales yet</p> : (
            <ol className="space-y-3">
              {data.topProducts.map((p, i) => (
                <li key={p.name} className="flex items-center gap-3 text-sm">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-leaf-50 text-xs font-bold text-leaf-700">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate">{p.name}</span>
                  <span className="text-right"><b>{p.quantity}</b> sold<p className="text-xs text-earth-400">{money(p.revenue)}</p></span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}
