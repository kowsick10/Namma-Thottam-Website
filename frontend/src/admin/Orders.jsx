import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Search } from 'lucide-react';
import { adminApi } from '../api/services';
import { errorMessage } from '../api/client';
import OrderTimeline from '../components/OrderTimeline';
import { Modal, PageLoader, Pagination, Spinner, StatusBadge } from '../components/ui';
import { formatDate, formatDateTime, money, ORDER_STATUSES, statusLabel } from '../utils/format';
import { AdminPageHeader } from './AdminLayout';

const NEXT = {
  PLACED: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PACKED', 'CANCELLED'],
  PACKED: ['OUT_FOR_DELIVERY', 'CANCELLED'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'CANCELLED'],
  DELIVERED: [],
  CANCELLED: [],
};

function OrderDrawer({ id, onClose, onChanged }) {
  const [order, setOrder] = useState(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    adminApi.order(id).then(setOrder).catch((e) => toast.error(errorMessage(e)));
  }, [id]);

  const move = async (status) => {
    setBusy(true);
    try {
      const updated = await adminApi.updateOrderStatus(order.id, status, note.trim() || undefined);
      setOrder(updated);
      setNote('');
      toast.success(`Order marked ${statusLabel(status).toLowerCase()}`);
      onChanged();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const refund = async () => {
    setBusy(true);
    try {
      setOrder(await adminApi.markRefunded(order.id));
      toast.success('Refund recorded');
      onChanged();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={order ? `Order ${order.orderNumber}` : 'Order'} size="max-w-4xl">
      {!order ? <PageLoader /> : (
        <div className="grid gap-5 md:grid-cols-2">
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap gap-2"><StatusBadge status={order.status} /><StatusBadge status={order.paymentStatus} /><span className="chip bg-earth-100 text-earth-700">{statusLabel(order.paymentMethod)}</span></div>
            <div className="rounded-2xl bg-earth-50 p-3">
              <p className="font-bold">{order.customerName}</p>
              <p className="text-earth-500">{order.customerEmail}</p>
              <p className="mt-2">{order.shippingAddress.name} · {order.shippingAddress.phone}</p>
              <p className="text-earth-500">{[order.shippingAddress.line1, order.shippingAddress.line2, order.shippingAddress.landmark, order.shippingAddress.city, order.shippingAddress.district].filter(Boolean).join(', ')} - {order.shippingAddress.pincode}</p>
              <p className="mt-2"><b>Delivery:</b> {order.sameDay && '⚡ '}{formatDate(order.deliveryDate)} · {order.slotLabel}</p>
              {order.notes && <p className="mt-1"><b>Note:</b> {order.notes}</p>}
            </div>
            <div>
              {order.items.map((i, idx) => (
                <div key={idx} className="flex justify-between border-b border-earth-50 py-1.5">
                  <span>{i.productName} <span className="text-earth-400">({i.unitLabel}) × {i.quantity}</span></span>
                  <b>{money(i.lineTotal)}</b>
                </div>
              ))}
              <div className="mt-2 space-y-0.5">
                <div className="flex justify-between"><span>Subtotal</span><span>{money(order.subtotal)}</span></div>
                {Number(order.discount) > 0 && <div className="flex justify-between"><span>Coupon {order.couponCode}</span><span>- {money(order.discount)}</span></div>}
                <div className="flex justify-between"><span>Delivery</span><span>{money(order.deliveryCharge)}</span></div>
                <div className="flex justify-between text-base font-extrabold"><span>Total</span><span>{money(order.total)}</span></div>
              </div>
            </div>
          </div>
          <div className="space-y-4">
            {NEXT[order.status].length > 0 && (
              <div className="rounded-2xl border border-earth-100 p-3">
                <p className="label">Update status</p>
                <input className="input mb-2" placeholder="Note for customer (optional)" maxLength={255} value={note} onChange={(e) => setNote(e.target.value)} />
                <div className="flex flex-wrap gap-2">
                  {NEXT[order.status].map((s) => (
                    <button key={s} disabled={busy} onClick={() => move(s)} className={s === 'CANCELLED' ? 'btn-outline border-red-300 text-red-600 hover:bg-red-50' : 'btn-primary'}>
                      {busy && <Spinner className="h-4 w-4" />} {s === 'CANCELLED' ? 'Cancel order' : `Mark ${statusLabel(s)}`}
                    </button>
                  ))}
                </div>
                {order.paymentMethod === 'RAZORPAY' && order.paymentStatus !== 'PAID' && order.status === 'PLACED' && (
                  <p className="mt-2 text-xs text-amber-700">Online payment not verified yet - this order cannot be confirmed until it is paid.</p>
                )}
              </div>
            )}
            {order.paymentStatus === 'REFUND_PENDING' && (
              <div className="rounded-2xl bg-purple-50 p-3 text-sm text-purple-800">
                Refund of {money(order.total)} pending. Issue it from the Razorpay dashboard, then
                <button className="btn-primary ml-2 px-3 py-1.5" onClick={refund} disabled={busy}>Mark refunded</button>
              </div>
            )}
            <div className="rounded-2xl border border-earth-100 p-3">
              <p className="label">Timeline</p>
              <OrderTimeline order={order} />
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}

export default function Orders() {
  const [params, setParams] = useSearchParams();
  const [filters, setFilters] = useState(() => ({ status: '', q: params.get('q') || '', deliveryDate: '', page: 0 }));
  const [search, setSearch] = useState(() => params.get('q') || '');
  const [result, setResult] = useState(null);
  const openId = params.get('open');

  const load = useCallback(() => {
    adminApi.orders({
      status: filters.status || undefined, q: filters.q || undefined, deliveryDate: filters.deliveryDate || undefined, page: filters.page, size: 20,
    }).then(setResult).catch((e) => toast.error(errorMessage(e)));
  }, [filters]);
  useEffect(() => {
    load();
  }, [load]);

  return (
    <div>
      <AdminPageHeader title="Orders" subtitle="Process and track customer orders" />
      <div className="no-scrollbar mb-3 flex gap-2 overflow-x-auto">
        {['', ...ORDER_STATUSES].map((s) => (
          <button key={s || 'all'} onClick={() => setFilters({ ...filters, status: s, page: 0 })}
            className={`whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-semibold ${filters.status === s ? 'bg-leaf-600 text-white' : 'bg-white text-earth-600 ring-1 ring-earth-100'}`}>
            {s ? statusLabel(s) : 'All'}
          </button>
        ))}
      </div>
      <div className="card mb-4 flex flex-wrap gap-2 p-3">
        <form className="flex flex-1 gap-2" onSubmit={(e) => { e.preventDefault(); setFilters({ ...filters, q: search, page: 0 }); }}>
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-earth-400" />
            <input className="input pl-9" placeholder="Order no, customer, phone or PIN code" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <button className="btn-outline">Search</button>
        </form>
        <label className="flex items-center gap-2 text-sm text-earth-500">Delivery date
          <input type="date" className="input w-auto" value={filters.deliveryDate} onChange={(e) => setFilters({ ...filters, deliveryDate: e.target.value, page: 0 })} />
        </label>
      </div>

      {!result ? <PageLoader /> : (
        <div className="card overflow-x-auto">
          <table className="table-nt">
            <thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th><th>Delivery</th><th>Placed</th></tr></thead>
            <tbody>
              {result.content.map((o) => (
                <tr key={o.id} className="cursor-pointer" onClick={() => setParams({ open: o.id })}>
                  <td className="font-semibold text-leaf-700">{o.orderNumber}</td>
                  <td>{o.customerName}<p className="text-xs text-earth-400">{o.pincode}</p></td>
                  <td>{o.itemCount}</td>
                  <td className="font-semibold">{money(o.total)}</td>
                  <td><p className="text-xs">{o.paymentMethod}</p><StatusBadge status={o.paymentStatus} /></td>
                  <td><StatusBadge status={o.status} /></td>
                  <td className="whitespace-nowrap text-xs">{formatDate(o.deliveryDate, { day: 'numeric', month: 'short' })}<p className="text-earth-400">{o.slotLabel}</p></td>
                  <td className="whitespace-nowrap text-xs">{formatDateTime(o.createdAt)}</td>
                </tr>
              ))}
              {result.content.length === 0 && <tr><td colSpan={8} className="py-10 text-center text-earth-400">No orders match these filters</td></tr>}
            </tbody>
          </table>
          <div className="pb-3"><Pagination page={result.page} totalPages={result.totalPages} onChange={(page) => setFilters({ ...filters, page })} /></div>
        </div>
      )}
      {openId && <OrderDrawer id={openId} onClose={() => setParams({})} onChanged={load} />}
    </div>
  );
}
