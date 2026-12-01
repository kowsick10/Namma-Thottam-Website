import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Clock, Download, IndianRupee, PackageCheck, ShoppingBag, Timer, Trash2 } from 'lucide-react';
import { storeApi } from '../api/services';
import { errorMessage } from '../api/client';
import { AdminPageHeader } from '../admin/AdminLayout';
import { RevenueTrend, SimpleBars, StatCard } from '../admin/charts';
import { PageLoader, Spinner } from '../components/ui';
import { isoDate, money } from '../utils/format';

const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return isoDate(d); };

export default function StoreReports() {
  const [range, setRange] = useState({ from: daysAgo(6), to: isoDate() });
  const [report, setReport] = useState(null);
  const [downloading, setDownloading] = useState(false);

  const load = useCallback(() => {
    setReport(null);
    storeApi.report(range.from, range.to).then(setReport).catch((e) => toast.error(errorMessage(e)));
  }, [range]);
  useEffect(() => { load(); }, [load]);

  const download = async () => {
    setDownloading(true);
    try {
      const blob = await storeApi.reportCsv(range.from, range.to);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `store-orders-${range.from}-to-${range.to}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-5">
      <AdminPageHeader title="Store reports" subtitle="Daily sales and store performance"
        actions={(
          <div className="flex flex-wrap items-end gap-2">
            {[['Today', 0], ['7 days', 6], ['30 days', 29]].map(([l, n]) => (
              <button key={l} className="btn-ghost px-3 py-1.5" onClick={() => setRange({ from: daysAgo(n), to: isoDate() })}>{l}</button>
            ))}
            <input type="date" className="input w-auto py-1.5" aria-label="From" value={range.from} max={range.to} onChange={(e) => setRange({ ...range, from: e.target.value })} />
            <input type="date" className="input w-auto py-1.5" aria-label="To" value={range.to} min={range.from} max={isoDate()} onChange={(e) => setRange({ ...range, to: e.target.value })} />
            <button className="btn-outline px-3 py-1.5" onClick={download} disabled={downloading}>{downloading ? <Spinner className="h-4 w-4" /> : <Download className="h-4 w-4" />} CSV</button>
          </div>
        )} />
      {!report ? <PageLoader /> : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Collected revenue" value={money(report.revenue)} icon={IndianRupee} hint={`Avg order ${money(report.averageOrderValue)}`} />
            <StatCard label="Orders" value={report.totalOrders} icon={ShoppingBag} hint={`${report.delivered} delivered · ${report.cancelled} cancelled`} />
            <StatCard label="Units sold" value={report.unitsSold} icon={PackageCheck} />
            <StatCard label="On time" value={report.onTimePercent == null ? '—' : `${report.onTimePercent}%`} icon={Clock} hint="Delivered before the slot ended" />
            <StatCard label="Order to packed" value={report.avgPackMinutes == null ? '—' : `${report.avgPackMinutes} min`} icon={Timer} hint="Average" />
            <StatCard label="Packed to delivered" value={report.avgDeliveryMinutes == null ? '—' : `${report.avgDeliveryMinutes} min`} icon={Timer} hint="Average" />
            <StatCard label="Damaged units" value={report.writeOffs.DAMAGED || 0} icon={Trash2} tone="earth" />
            <StatCard label="Expired units" value={report.writeOffs.EXPIRED || 0} icon={Trash2} tone="earth" />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="card p-4"><h2 className="mb-2 font-bold">Daily collected revenue</h2><RevenueTrend data={report.daily} /></div>
            <div className="card p-4"><h2 className="mb-2 font-bold">Top products (units)</h2>
              {report.topProducts.length ? <SimpleBars data={report.topProducts} xKey="name" yKey="quantity" horizontal /> : <p className="py-10 text-center text-sm text-earth-400">No sales in this period</p>}
            </div>
          </div>
          <div className="card overflow-x-auto p-4">
            <h2 className="mb-2 font-bold">Day by day</h2>
            <table className="table-nt">
              <thead><tr><th>Date</th><th>Orders</th><th>Delivered</th><th>Cancelled</th><th className="text-right">Collected</th></tr></thead>
              <tbody>
                {[...report.daily].reverse().map((d) => (
                  <tr key={d.date}><td>{new Date(d.date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</td><td>{d.orders}</td><td>{d.delivered}</td><td>{d.cancelled}</td><td className="text-right font-semibold">{money(d.revenue)}</td></tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-xs text-earth-400">Revenue counts paid orders only (cash-on-delivery orders count once delivered). Write-offs are store-wide.</p>
          </div>
        </>
      )}
    </div>
  );
}
