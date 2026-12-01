import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Camera, CheckCircle2, Circle, Minus, PackageCheck, Phone, Plus, Printer, ScanLine, Truck, XCircle,
} from 'lucide-react';
import { storeApi } from '../api/services';
import { errorMessage } from '../api/client';
import ProductImage from '../components/ProductImage';
import { Modal, PageLoader, Spinner, StatusBadge } from '../components/ui';
import { formatDate, formatDateTime, money, statusLabel } from '../utils/format';
import CameraScanner, { cameraScanSupported } from './CameraScanner';

const ASSIGNMENT_LABEL = {
  OFFERED: 'Offered - waiting for the partner to accept',
  ACCEPTED: 'Accepted - partner is coming to the store',
  PICKED_UP: 'Picked up - on the way to the customer',
  DELIVERED: 'Delivered',
};

/** Opens a printable packing slip (order number, pickup code, items) in a new window. */
function printSlip(detail) {
  const w = window.open('', '_blank', 'width=420,height=640');
  if (!w) {
    toast.error('Allow pop-ups to print the packing slip');
    return;
  }
  const d = w.document;
  d.title = `Packing slip ${detail.summary.orderNumber}`;
  const style = d.createElement('style');
  style.textContent = 'body{font-family:system-ui,sans-serif;padding:16px}h1{font-size:18px;margin:0}'
    + '.code{font-size:40px;font-weight:800;letter-spacing:8px;border:3px dashed #000;text-align:center;padding:8px;margin:12px 0}'
    + 'td{padding:4px 0;border-bottom:1px solid #ddd;font-size:13px}table{width:100%;border-collapse:collapse}';
  d.head.appendChild(style);
  const add = (tag, text, cls) => {
    const el = d.createElement(tag);
    if (text != null) el.textContent = text;
    if (cls) el.className = cls;
    d.body.appendChild(el);
    return el;
  };
  add('h1', `Namma Thottam · #${detail.summary.orderNumber}`);
  add('p', `${detail.shippingAddress.name} · ${detail.shippingAddress.pincode} · ${detail.summary.slotLabel || ''}`);
  add('p', 'PICKUP CODE (delivery partner enters this in the app)');
  add('div', detail.pickupCode, 'code');
  add('p', detail.summary.paymentMethod === 'COD' ? `CASH ON DELIVERY: collect ${money(detail.summary.total)}` : 'PREPAID');
  const table = add('table');
  detail.items.forEach((i) => {
    const tr = d.createElement('tr');
    const a = d.createElement('td');
    a.textContent = `${i.productName} (${i.unitLabel})`;
    const b = d.createElement('td');
    b.textContent = `× ${i.quantity}`;
    b.style.textAlign = 'right';
    tr.append(a, b);
    table.appendChild(tr);
  });
  w.focus();
  w.print();
}

export default function OrderWorkbench({ orderId, onClose, onChanged }) {
  const [detail, setDetail] = useState(null);
  const [busy, setBusy] = useState('');
  const [code, setCode] = useState('');
  const [camera, setCamera] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState('');
  const scanRef = useRef(null);

  const load = useCallback(() => storeApi.order(orderId).then(setDetail).catch((e) => toast.error(errorMessage(e))), [orderId]);
  useEffect(() => { load(); }, [load]);

  const run = async (key, fn, success) => {
    setBusy(key);
    try {
      const d = await fn();
      if (d?.summary) setDetail(d);
      if (success) toast.success(success);
      onChanged?.();
      return d;
    } catch (e) {
      toast.error(errorMessage(e));
      return null;
    } finally {
      setBusy('');
    }
  };

  const scan = useCallback(async (value) => {
    const barcode = value.trim();
    if (!barcode) return;
    setCode('');
    try {
      const d = await storeApi.pick(orderId, { barcode, quantity: 1 });
      setDetail(d);
      const item = d.items.find((i) => i.barcode === barcode);
      toast.success(`${item?.productName || 'Item'} ${item ? `${item.pickedQuantity}/${item.quantity}` : ''}`, { duration: 1200 });
      onChanged?.();
    } catch (e) {
      toast.error(errorMessage(e));
    }
    scanRef.current?.focus();
  }, [orderId, onChanged]);

  if (!detail) return <Modal open onClose={onClose} title="Order"><PageLoader label="Loading order..." /></Modal>;

  const s = detail.summary;
  const a = detail.shippingAddress;
  const picking = s.status === 'CONFIRMED';
  const pickedUnits = detail.items.reduce((n, i) => n + i.pickedQuantity, 0);
  const totalUnits = detail.items.reduce((n, i) => n + i.quantity, 0);

  const footer = (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {['PLACED', 'CONFIRMED', 'PACKED'].includes(s.status) && (
        <button className="btn-ghost text-red-600" onClick={() => setCancelOpen(true)}><XCircle className="h-4 w-4" /> Cancel order</button>
      )}
      {s.status === 'PLACED' && (
        <button className="btn-primary" disabled={s.awaitingPayment || busy} onClick={() => run('accept', () => storeApi.accept(orderId), 'Order accepted - start picking')}>
          {busy === 'accept' && <Spinner className="h-4 w-4 text-white" />} {s.awaitingPayment ? 'Waiting for online payment' : 'Accept & start picking'}
        </button>
      )}
      {picking && (
        <button className="btn-primary" disabled={!detail.allPicked || busy} onClick={() => run('pack', () => storeApi.pack(orderId), 'Packed - finding a delivery partner')}>
          {busy === 'pack' ? <Spinner className="h-4 w-4 text-white" /> : <PackageCheck className="h-4 w-4" />} Mark packed
        </button>
      )}
      {s.status === 'PACKED' && detail.pickupCode && (
        <button className="btn-outline" onClick={() => printSlip(detail)}><Printer className="h-4 w-4" /> Print packing slip</button>
      )}
    </div>
  );

  return (
    <Modal open onClose={onClose} size="max-w-3xl" title={`Order #${s.orderNumber}`} footer={footer}>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <StatusBadge status={s.status} />
          <span className={`chip ${s.paymentMethod === 'COD' ? 'bg-amber-100 text-amber-800' : 'bg-leaf-100 text-leaf-800'}`}>
            {s.paymentMethod === 'COD' ? `COD · collect ${money(s.total)}` : `Online · ${statusLabel(s.paymentStatus)}`}
          </span>
          <span className="text-earth-500">{s.sameDay ? '⚡ Today' : formatDate(s.deliveryDate)} · {s.slotLabel}</span>
          <span className="text-earth-400">Placed {formatDateTime(s.createdAt)}</span>
        </div>

        {s.status === 'PACKED' && detail.pickupCode && (
          <div className="flex flex-wrap items-center gap-4 rounded-2xl border-2 border-dashed border-earth-300 bg-earth-50 p-4">
            <div>
              <p className="label">Pickup code</p>
              <p className="font-mono text-3xl font-extrabold tracking-[0.3em]" aria-label={`Pickup code ${detail.pickupCode.split('').join(' ')}`}>{detail.pickupCode}</p>
            </div>
            <p className="max-w-xs text-sm text-earth-600">The delivery partner types this code in their app when they collect the bag. Print it on the packing slip.</p>
          </div>
        )}

        {s.assignment ? (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-sky-50 p-3 text-sm">
            <Truck className="h-5 w-5 text-sky-700" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{s.assignment.partnerName} · {s.assignment.vehicleNumber || s.assignment.vehicleType}</p>
              <p className="text-earth-600">{ASSIGNMENT_LABEL[s.assignment.status] || s.assignment.status}</p>
            </div>
            {s.assignment.partnerPhone && <a className="btn-ghost px-3 py-1.5" href={`tel:${s.assignment.partnerPhone}`}><Phone className="h-4 w-4" /> Call</a>}
          </div>
        ) : s.status === 'PACKED' && (
          <p className="rounded-2xl bg-amber-50 p-3 text-sm text-amber-800">Looking for a free delivery partner. Offers are retried every 30 seconds, or choose someone below.</p>
        )}

        {s.status === 'PACKED' && s.assignment?.status !== 'PICKED_UP' && detail.availablePartners.length > 0 && (
          <div>
            <p className="label">Hand to a partner</p>
            <div className="flex flex-wrap gap-2">
              {detail.availablePartners.map((p) => (
                <button key={p.id} className="btn-outline px-3 py-1.5" disabled={!!busy}
                  onClick={() => run(`assign-${p.id}`, () => storeApi.assign(orderId, p.id), `Offered to ${p.name}`)}>
                  {busy === `assign-${p.id}` && <Spinner className="h-4 w-4" />} {p.name}
                  {p.distanceKm != null && <span className="text-xs text-earth-400">{p.distanceKm} km</span>}
                </button>
              ))}
            </div>
          </div>
        )}

        {picking && (
          <div className="rounded-2xl border border-leaf-200 bg-leaf-50/50 p-3">
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); scan(code); }}>
              <label className="sr-only" htmlFor="scan-input">Scan or type barcode</label>
              <div className="relative flex-1">
                <ScanLine className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-earth-400" aria-hidden="true" />
                <input id="scan-input" ref={scanRef} autoFocus className="input pl-9 font-mono" inputMode="numeric" placeholder="Scan barcode (USB scanner) or type it"
                  value={code} onChange={(e) => setCode(e.target.value)} />
              </div>
              <button className="btn-primary" disabled={!code.trim()}>Add</button>
              {cameraScanSupported() && (
                <button type="button" className="btn-outline" onClick={() => setCamera((c) => !c)} aria-pressed={camera}><Camera className="h-4 w-4" /> Camera</button>
              )}
            </form>
            {camera && <div className="mt-3"><CameraScanner onCode={scan} onClose={() => setCamera(false)} /></div>}
            <p className="mt-2 text-xs text-earth-500">Picked {pickedUnits} of {totalUnits} units. Take the batch shown first - it expires soonest.</p>
          </div>
        )}

        <ul className="divide-y divide-earth-100 rounded-2xl border border-earth-100">
          {detail.items.map((i) => (
            <li key={i.itemId} className={`flex items-center gap-3 p-3 ${i.complete && picking ? 'bg-leaf-50/60' : ''}`}>
              {picking ? (i.complete ? <CheckCircle2 className="h-5 w-5 shrink-0 text-leaf-600" aria-label="Picked" /> : <Circle className="h-5 w-5 shrink-0 text-earth-300" aria-label="Not picked" />) : null}
              <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl"><ProductImage src={i.imageUrl} name={i.productName} emojiSize="text-xl" /></div>
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-semibold">{i.productName}</p>
                <p className="text-xs text-earth-500">{i.unitLabel}{i.barcode && <> · <span className="font-mono">{i.barcode}</span></>}</p>
                {i.suggestedBatches.length > 0 && (
                  <p className="mt-0.5 text-xs">
                    {i.suggestedBatches.map((b, idx) => (
                      <span key={b.batchId} className={`mr-2 ${b.expired ? 'text-red-600 line-through' : idx === 0 ? 'font-semibold text-leaf-700' : 'text-earth-400'}`}>
                        {b.batchCode}{b.expiryDate && ` · exp ${formatDate(b.expiryDate, { day: 'numeric', month: 'short' })}`} ({b.quantityRemaining})
                      </span>
                    ))}
                  </p>
                )}
              </div>
              {picking ? (
                <div className="flex items-center gap-1">
                  <button className="btn-ghost h-8 w-8 p-0" aria-label={`One less ${i.productName}`} disabled={i.pickedQuantity === 0}
                    onClick={() => run('pick', () => storeApi.pick(orderId, { itemId: i.itemId, quantity: -1 }))}><Minus className="h-4 w-4" /></button>
                  <span className="w-12 text-center text-sm font-bold">{i.pickedQuantity}/{i.quantity}</span>
                  <button className="btn-ghost h-8 w-8 p-0" aria-label={`One more ${i.productName}`} disabled={i.complete}
                    onClick={() => run('pick', () => storeApi.pick(orderId, { itemId: i.itemId, quantity: 1 }))}><Plus className="h-4 w-4" /></button>
                </div>
              ) : <span className="text-sm font-bold">× {i.quantity}</span>}
            </li>
          ))}
        </ul>

        <div className="grid gap-3 text-sm sm:grid-cols-2">
          <div className="rounded-2xl bg-earth-50 p-3">
            <p className="label">Deliver to</p>
            <p className="font-semibold">{a.name} · {a.phone}</p>
            <p className="text-earth-600">{[a.line1, a.line2, a.landmark, a.city].filter(Boolean).join(', ')} - {a.pincode}</p>
            {detail.notes && <p className="mt-1"><b>Note:</b> {detail.notes}</p>}
          </div>
          <div className="rounded-2xl bg-earth-50 p-3">
            <p className="label">History</p>
            <ul className="space-y-1">
              {detail.history.map((h, idx) => <li key={idx}><span className="text-earth-400">{formatDateTime(h.changedAt)}</span> · {h.note}</li>)}
            </ul>
          </div>
        </div>
      </div>

      <Modal open={cancelOpen} onClose={() => setCancelOpen(false)} title="Cancel this order?" size="max-w-md"
        footer={<div className="flex justify-end gap-2"><button className="btn-ghost" onClick={() => setCancelOpen(false)}>Keep order</button>
          <button className="btn-danger" disabled={!reason.trim() || !!busy} onClick={async () => { if (await run('cancel', () => storeApi.cancel(orderId, reason.trim()), 'Order cancelled')) setCancelOpen(false); }}>
            {busy === 'cancel' && <Spinner className="h-4 w-4 text-white" />} Cancel order</button></div>}>
        <p className="text-sm text-earth-600">The customer is told the reason. Reserved stock goes back on sale and packed units return to their batches. Paid orders are marked for refund.</p>
        <label className="sr-only" htmlFor="cancel-reason">Reason</label>
        <textarea id="cancel-reason" className="input mt-3" rows={3} maxLength={200} placeholder="Reason (e.g. item damaged, out of stock)" value={reason} onChange={(e) => setReason(e.target.value)} />
      </Modal>
    </Modal>
  );
}
