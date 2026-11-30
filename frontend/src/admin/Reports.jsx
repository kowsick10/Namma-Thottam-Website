import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Download, IndianRupee, Percent, ShoppingBag, Wallet } from 'lucide-react';
import { adminApi } from '../api/services';
import { errorMessage } from '../api/client';
import { PageLoader } from '../components/ui';
import { isoDate, money, statusLabel } from '../utils/format';
import { AdminPageHeader } from './AdminLayout';
import { RevenueTrend, SimpleBars, StatCard } from './charts';

const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return isoDate(d); };
const PRESETS = [['7 days', 6], ['30 days', 29], ['90 days', 89]];

function downloadCsv(report) {
  const rows = [['Date', 'Orders', 'Revenue'], ...report.daily.map((d) => [d.date, d.orders, d.revenue])];
  const csv = rows.map((r) => r.join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `namma-thottam-sales-${report.from}-to-${report.to}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function Reports() {
  const [range, setRange] = useState({ from: daysAgo(29), to: isoDate() });
  const [report, setReport] = useState(null);

  const load = useCallback(() => {
    setReport(null);
    adminApi.salesReport(range.from, range.to).then(setReport).catch((e) => toast.error(errorMessage(e)));
  }, [range]);
  useEffect(() => {
    load();
  }, [load]);

  return (
    <div>
      <AdminPageHeader title="Reports & analytics" subtitle="Sales performance for the selected period (cancelled orders excluded)"
        actions={report && <button className="btn-outline" onClick={() => downloadCsv(report)}><Download className="h-4 w-4" /> Export CSV</button>} />

      <div className="card mb-5 flex flex-wrap items-center gap-2 p-3">
        {PRESETS.map(([label, n]) => (
          <button key={label} onClick={() => setRange({ from: daysAgo(n), to: isoDate() })}
            className={`rounded-full px-3 py-1.5 text-sm font-semibold ${range.from === daysAgo(n) && range.to === isoDate() ? 'bg-leaf-600 text-white' : 'bg-earth-50 text-earth-600'}`}>
            Last {label}
          </button>
        ))}
        <span className="ml-auto flex items-center gap-2 text-sm">
          <input type="date" className="input w-auto py-2" value={range.from} max={range.to} onChange={(e) => setRange({ ...range, from: e.target.value })} />
          to
          <input type="date" className="input w-auto py-2" value={range.to} min={range.from} onChange={(e) => setRange({ ...range, to: e.target.value })} />
        </span>
      </div>

      {!report ? <PageLoader label="Crunching numbers..." /> : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Gross revenue" value={money(report.grossRevenue)} icon={IndianRupee} />
            <StatCard label="Collected (paid)" value={money(report.paidRevenue)} icon={Wallet} tone="earth" />
            <StatCard label="Orders" value={report.totalOrders} icon={ShoppingBag} tone="sun" hint={`Avg. order ${money(report.averageOrderValue)}`} />
            <StatCard label="Coupon discounts" value={money(report.totalDiscount)} icon={Percent} tone="red" />
          </div>

          <div className="card mt-5 p-4">
            <h2 className="mb-3 font-bold">Daily revenue</h2>
            <RevenueTrend data={report.daily} height={280} />
          </div>

          <div className="mt-5 grid gap-4 xl:grid-cols-2">
            <div className="card p-4">
              <h2 className="mb-3 font-bold">Revenue by category</h2>
              {report.byCategory.length === 0 ? <p className="text-sm text-earth-400">No sales in this period</p> : (
                <SimpleBars data={report.byCategory} xKey="category" yKey="revenue" horizontal valueFormatter={money}
                  height={Math.max(200, report.byCategory.length * 40)} />
              )}
            </div>
            <div className="card p-4">
              <h2 className="mb-3 font-bold">Top products</h2>
              <table className="table-nt">
                <thead><tr><th>#</th><th>Product</th><th className="text-right">Qty</th><th className="text-right">Revenue</th></tr></thead>
                <tbody>
                  {report.topProducts.map((p, i) => (
                    <tr key={p.name}><td>{i + 1}</td><td>{p.name}</td><td className="text-right">{p.quantity}</td><td className="text-right font-semibold">{money(p.revenue)}</td></tr>
                  ))}
                  {report.topProducts.length === 0 && <tr><td colSpan={4} className="py-6 text-center text-earth-400">No sales</td></tr>}
                </tbody>
              </table>
              <h3 className="mb-2 mt-5 text-sm font-bold">By payment method</h3>
              <div className="grid grid-cols-2 gap-3">
                {Object.entries(report.byPaymentMethod).map(([m, v]) => (
                  <div key={m} className="rounded-xl bg-earth-50 p-3"><p className="text-xs text-earth-500">{statusLabel(m)}</p><p className="text-lg font-extrabold">{money(v)}</p></div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
