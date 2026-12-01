import { useCallback, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Clock, Search, Truck } from 'lucide-react';
import { storeApi } from '../api/services';
import { errorMessage } from '../api/client';
import { AdminPageHeader } from '../admin/AdminLayout';
import { EmptyState, Pagination, StatusBadge } from '../components/ui';
import { chime, usePolling } from '../hooks/usePolling';
import { formatDate, formatDateTime, money, ORDER_STATUSES, statusLabel } from '../utils/format';
import OrderWorkbench from './OrderWorkbench';

const COLUMNS = [
  { key: 'new', title: 'New', hint: 'Accept to start picking', match: (o) => o.status === 'PLACED' },
  { key: 'picking', title: 'Picking', hint: 'Scan items, then pack', match: (o) => o.status === 'CONFIRMED' },
  { key: 'ready', title: 'Ready for pickup', hint: 'Waiting for the partner', match: (o) => o.status === 'PACKED' },
  { key: 'out', title: 'Out for delivery', hint: 'With the partner', match: (o) => o.status === 'OUT_FOR_DELIVERY' },
];

function OrderCard({ o, onOpen }) {
  return (
    <button onClick={() => onOpen(o.id)} className="card block w-full p-3 text-left transition hover:border-leaf-300 hover:shadow-md">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-sm font-bold">#{o.orderNumber.slice(-6)}</span>
        <span className="text-sm font-bold">{money(o.total)}</span>
      </div>
      <p className="mt-1 truncate text-sm">{o.customerName} · {o.pincode}</p>
      <p className="mt-1 flex items-center gap-1 text-xs text-earth-500"><Clock className="h-3 w-3" aria-hidden="true" /> {o.sameDay ? 'Today' : formatDate(o.deliveryDate, { day: 'numeric', month: 'short' })} · {o.slotLabel}</p>
      <div className="mt-2 flex flex-wrap gap-1">
        <span className="chip bg-earth-100 text-earth-700">{o.units} units</span>
        {o.paymentMethod === 'COD' && <span className="chip bg-amber-100 text-amber-800">COD</span>}
        {o.awaitingPayment && <span className="chip bg-sky-100 text-sky-800">Awaiting payment</span>}
        {o.status === 'CONFIRMED' && <span className="chip bg-leaf-100 text-leaf-800">{o.pickedUnits}/{o.units} picked</span>}
        {o.assignment && <span className="chip bg-sky-100 text-sky-800"><Truck className="h-3 w-3" /> {o.assignment.partnerName.split(' ')[0]} · {statusLabel(o.assignment.status).toLowerCase()}</span>}
        {o.status === 'PACKED' && !o.assignment && <span className="chip bg-red-100 text-red-700">No partner yet</span>}
      </div>
    </button>
  );
}

/** Live four-column order board. Polls every 15 s and chimes when a new order arrives. */
export function QueueBoard({ orders, onOpen }) {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {COLUMNS.map((c) => {
        const list = orders.filter(c.match);
        return (
          <section key={c.key} className="rounded-2xl bg-white/60 p-3" aria-label={c.title}>
            <h2 className="flex items-center justify-between font-bold">{c.title} <span className="chip bg-earth-100 text-earth-700">{list.length}</span></h2>
            <p className="mb-2 text-xs text-earth-400">{c.hint}</p>
            <div className="space-y-2">
              {list.length ? list.map((o) => <OrderCard key={o.id} o={o} onOpen={onOpen} />) : <p className="py-6 text-center text-sm text-earth-400">Nothing here</p>}
            </div>
          </section>
        );
      })}
    </div>
  );
}

export function useQueue(onNew) {
  const [orders, setOrders] = useState(null);
  const seen = useRef(null);
  const load = useCallback(() => storeApi.queue().then((list) => {
    const ids = new Set(list.filter((o) => o.status === 'PLACED' && !o.awaitingPayment).map((o) => o.id));
    if (seen.current) {
      const fresh = [...ids].filter((id) => !seen.current.has(id));
      if (fresh.length) {
        chime();
        toast(`🛒 ${fresh.length} new order${fresh.length > 1 ? 's' : ''}`, { duration: 5000 });
        onNew?.();
      }
    }
    seen.current = ids;
    setOrders(list);
  }).catch((e) => toast.error(errorMessage(e))), [onNew]);
  usePolling(load, 15000);
  return [orders, load];
}

function AllOrders({ onOpen }) {
  const [filters, setFilters] = useState({ status: '', q: '', page: 0 });
  const [search, setSearch] = useState('');
  const [result, setResult] = useState(null);
  const load = useCallback(() => storeApi.orders({ status: filters.status || undefined, q: filters.q || undefined, page: filters.page })
    .then(setResult).catch((e) => toast.error(errorMessage(e))), [filters]);
  usePolling(load, 60000);

  return (
    <div className="card p-4">
      <div className="mb-3 flex flex-wrap gap-2">
        <form className="relative min-w-52 flex-1" onSubmit={(e) => { e.preventDefault(); setFilters({ ...filters, q: search, page: 0 }); }}>
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-earth-400" aria-hidden="true" />
          <input className="input pl-9" placeholder="Order number, name or phone" aria-label="Search orders" value={search} onChange={(e) => setSearch(e.target.value)} />
        </form>
        <select className="input w-auto" aria-label="Status" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value, page: 0 })}>
          <option value="">All statuses</option>
          {ORDER_STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
        </select>
      </div>
      {result && !result.content.length ? <EmptyState icon="📦" title="No orders found" /> : (
        <div className="overflow-x-auto">
          <table className="table-nt">
            <thead><tr><th>Order</th><th>Placed</th><th>Customer</th><th>Status</th><th>Partner</th><th className="text-right">Total</th></tr></thead>
            <tbody>
              {result?.content.map((o) => (
                <tr key={o.id} className="cursor-pointer" onClick={() => onOpen(o.id)}>
                  <td className="font-mono font-semibold">{o.orderNumber}</td>
                  <td className="whitespace-nowrap text-xs">{formatDateTime(o.createdAt)}</td>
                  <td>{o.customerName}<span className="block text-xs text-earth-400">{o.pincode}</span></td>
                  <td><StatusBadge status={o.status} /></td>
                  <td>{o.assignment?.partnerName || '—'}</td>
                  <td className="text-right font-semibold">{money(o.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {result && <Pagination page={result.page} totalPages={result.totalPages} onChange={(page) => setFilters({ ...filters, page })} />}
    </div>
  );
}

export default function StoreOrders() {
  const [tab, setTab] = useState('live');
  const [openId, setOpenId] = useState(null);
  const [orders, reload] = useQueue();

  return (
    <div>
      <AdminPageHeader title="Orders" subtitle="Accept, pick, pack and hand over orders"
        actions={(
          <div className="flex rounded-xl bg-earth-100 p-1 text-sm" role="tablist">
            {[['live', 'Live board'], ['all', 'All orders']].map(([k, l]) => (
              <button key={k} role="tab" aria-selected={tab === k} className={`rounded-lg px-3 py-1.5 font-semibold ${tab === k ? 'bg-white shadow' : 'text-earth-600'}`} onClick={() => setTab(k)}>{l}</button>
            ))}
          </div>
        )} />
      {tab === 'live' ? (orders ? <QueueBoard orders={orders} onOpen={setOpenId} /> : <p className="text-sm text-earth-500">Loading orders...</p>)
        : <AllOrders onOpen={setOpenId} />}
      {openId && <OrderWorkbench orderId={openId} onClose={() => setOpenId(null)} onChanged={reload} />}
    </div>
  );
}
