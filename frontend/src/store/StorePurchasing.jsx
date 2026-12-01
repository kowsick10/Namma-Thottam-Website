import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { catalogApi, storeApi } from '../api/services';
import { errorMessage, fieldErrors } from '../api/client';
import { AdminPageHeader } from '../admin/AdminLayout';
import { EmptyState, Field, Modal, PageLoader, Pagination, Spinner, Toggle } from '../components/ui';
import { formatDate, formatDateTime, isoDate, money } from '../utils/format';

const PO_STATUS = {
  DRAFT: 'bg-earth-100 text-earth-700', ORDERED: 'bg-sky-100 text-sky-800', RECEIVED: 'bg-leaf-100 text-leaf-800', CANCELLED: 'bg-red-100 text-red-700',
};
const EMPTY_SUPPLIER = { name: '', contactName: '', phone: '', email: '', gstin: '', address: '', active: true };

function SupplierForm({ supplier, onSaved }) {
  const [f, setF] = useState({ ...EMPTY_SUPPLIER, ...supplier });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const body = { ...f, gstin: f.gstin?.toUpperCase() || '', email: f.email || null };
      if (supplier?.id) await storeApi.updateSupplier(supplier.id, body); else await storeApi.createSupplier(body);
      toast.success('Supplier saved');
      onSaved();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Supplier name" error={errors.name}><input className="input" required value={f.name} onChange={set('name')} /></Field>
        <Field label="Contact person"><input className="input" value={f.contactName || ''} onChange={set('contactName')} /></Field>
        <Field label="Phone" error={errors.phone}><input className="input" inputMode="numeric" maxLength={10} value={f.phone || ''} onChange={set('phone')} /></Field>
        <Field label="Email" error={errors.email}><input className="input" type="email" value={f.email || ''} onChange={set('email')} /></Field>
        <Field label="GSTIN" error={errors.gstin}><input className="input uppercase" maxLength={15} value={f.gstin || ''} onChange={set('gstin')} /></Field>
        <Field label="Address"><input className="input" value={f.address || ''} onChange={set('address')} /></Field>
      </div>
      <Toggle checked={f.active} onChange={(v) => setF({ ...f, active: v })} label="Active supplier" />
      <button className="btn-primary w-full" disabled={busy}>{busy && <Spinner className="h-4 w-4 text-white" />} Save supplier</button>
    </form>
  );
}

function PoForm({ suppliers, prefill, onSaved }) {
  const [supplierId, setSupplierId] = useState(suppliers.find((s) => s.active)?.id || '');
  const [expectedDate, setExpectedDate] = useState('');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState(prefill?.length ? prefill : [{ productId: '', productName: '', quantity: 1, unitCost: '' }]);
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (query.trim().length < 2) { setMatches([]); return undefined; }
    const t = setTimeout(() => catalogApi.suggest(query.trim()).then(setMatches).catch(() => {}), 250);
    return () => clearTimeout(t);
  }, [query]);

  const addProduct = (p) => {
    if (lines.some((l) => l.productId === p.id)) return toast.error('Already in this order');
    setLines([...lines.filter((l) => l.productId), { productId: p.id, productName: p.name, quantity: 10, unitCost: '' }]);
    setQuery('');
    setMatches([]);
    return undefined;
  };
  const update = (idx, k, v) => setLines(lines.map((l, i) => (i === idx ? { ...l, [k]: v } : l)));
  const valid = lines.filter((l) => l.productId);
  const total = valid.reduce((s, l) => s + Number(l.quantity || 0) * Number(l.unitCost || 0), 0);

  const submit = async (e) => {
    e.preventDefault();
    if (!valid.length) return toast.error('Add at least one product');
    if (valid.some((l) => !(Number(l.quantity) > 0) || l.unitCost === '')) return toast.error('Enter quantity and unit cost for every line');
    setBusy(true);
    try {
      const po = await storeApi.createPurchaseOrder({
        supplierId: Number(supplierId), expectedDate: expectedDate || null, notes,
        items: valid.map((l) => ({ productId: l.productId, quantity: Number(l.quantity), unitCost: Number(l.unitCost) })),
      });
      toast.success(`Purchase order ${po.poNumber} created`);
      onSaved();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  if (!suppliers.some((s) => s.active)) return <EmptyState icon="🚚" title="Add a supplier first" message="Purchase orders are raised against a supplier." />;

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Supplier">
          <select className="input" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
            {suppliers.filter((s) => s.active).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
        <Field label="Expected delivery"><input className="input" type="date" min={isoDate()} value={expectedDate} onChange={(e) => setExpectedDate(e.target.value)} /></Field>
      </div>
      <div className="relative">
        <Field label="Add product"><input className="input" placeholder="Type a product name" value={query} onChange={(e) => setQuery(e.target.value)} /></Field>
        {matches.length > 0 && (
          <ul className="absolute z-10 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border border-earth-100 bg-white shadow-lg">
            {matches.map((p) => <li key={p.id}><button type="button" className="w-full px-3 py-2 text-left text-sm hover:bg-leaf-50" onClick={() => addProduct(p)}>{p.name} <span className="text-earth-400">· {p.unitLabel}</span></button></li>)}
          </ul>
        )}
      </div>
      <table className="table-nt">
        <thead><tr><th>Product</th><th>Qty</th><th>Unit cost (₹)</th><th></th></tr></thead>
        <tbody>
          {valid.map((l) => {
            const idx = lines.indexOf(l);
            return (
              <tr key={l.productId}>
                <td className="font-semibold">{l.productName}</td>
                <td><input className="input w-20 py-1.5" type="number" min="1" value={l.quantity} onChange={(e) => update(idx, 'quantity', e.target.value)} aria-label={`Quantity of ${l.productName}`} /></td>
                <td><input className="input w-24 py-1.5" type="number" min="0" step="0.01" value={l.unitCost} onChange={(e) => update(idx, 'unitCost', e.target.value)} aria-label={`Unit cost of ${l.productName}`} /></td>
                <td><button type="button" className="rounded-lg p-2 text-red-600 hover:bg-red-50" onClick={() => setLines(lines.filter((_, i) => i !== idx))} aria-label={`Remove ${l.productName}`}><Trash2 className="h-4 w-4" /></button></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <Field label="Notes"><input className="input" maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      <div className="flex items-center justify-between"><span className="text-sm">Estimated cost <b>{money(total)}</b></span>
        <button className="btn-primary" disabled={busy}>{busy && <Spinner className="h-4 w-4 text-white" />} Create purchase order</button></div>
    </form>
  );
}

function ReceivePo({ po, onSaved }) {
  const [lines, setLines] = useState(po.items.map((i) => ({ itemId: i.id, name: i.productName, ordered: i.quantity, receivedQuantity: i.quantity, batchCode: '', expiryDate: '' })));
  const [busy, setBusy] = useState(false);
  const update = (idx, k, v) => setLines(lines.map((l, i) => (i === idx ? { ...l, [k]: v } : l)));
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await storeApi.receivePurchaseOrder(po.id, lines.map((l) => ({ itemId: l.itemId, receivedQuantity: Number(l.receivedQuantity), batchCode: l.batchCode || null, expiryDate: l.expiryDate || null })));
      toast.success('Goods received and added to stock');
      onSaved();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="space-y-3">
      <p className="text-sm text-earth-600">Enter what actually arrived. Each line becomes a stock batch; add the expiry date for perishables so FEFO picking works.</p>
      <div className="overflow-x-auto">
        <table className="table-nt">
          <thead><tr><th>Product</th><th>Ordered</th><th>Received</th><th>Batch code</th><th>Expiry</th></tr></thead>
          <tbody>
            {lines.map((l, idx) => (
              <tr key={l.itemId}>
                <td className="font-semibold">{l.name}</td><td>{l.ordered}</td>
                <td><input className="input w-20 py-1.5" type="number" min="0" max={l.ordered} value={l.receivedQuantity} onChange={(e) => update(idx, 'receivedQuantity', e.target.value)} aria-label={`Received ${l.name}`} /></td>
                <td><input className="input w-28 py-1.5 uppercase" maxLength={40} placeholder="auto" value={l.batchCode} onChange={(e) => update(idx, 'batchCode', e.target.value)} aria-label={`Batch code for ${l.name}`} /></td>
                <td><input className="input py-1.5" type="date" min={isoDate()} value={l.expiryDate} onChange={(e) => update(idx, 'expiryDate', e.target.value)} aria-label={`Expiry for ${l.name}`} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button className="btn-primary w-full" disabled={busy}>{busy && <Spinner className="h-4 w-4 text-white" />} Receive into stock</button>
    </form>
  );
}

export default function StorePurchasing() {
  const [suppliers, setSuppliers] = useState(null);
  const [pos, setPos] = useState(null);
  const [page, setPage] = useState(0);
  const [suggestions, setSuggestions] = useState([]);
  const [modal, setModal] = useState(null);

  const load = useCallback(() => {
    storeApi.suppliers().then(setSuppliers).catch((e) => toast.error(errorMessage(e)));
    storeApi.purchaseOrders({ page }).then(setPos).catch((e) => toast.error(errorMessage(e)));
    storeApi.replenishment().then(setSuggestions).catch(() => {});
  }, [page]);
  useEffect(() => { load(); }, [load]);
  const close = () => setModal(null);
  const saved = () => { close(); load(); };

  const act = async (fn, msg) => {
    try { await fn(); toast.success(msg); load(); } catch (e) { toast.error(errorMessage(e)); }
  };

  if (!suppliers || !pos) return <PageLoader />;

  return (
    <div className="space-y-5">
      <AdminPageHeader title="Purchasing" subtitle="Suppliers, purchase orders and stock replenishment"
        actions={<button className="btn-primary" onClick={() => setModal({ type: 'po' })}><Plus className="h-4 w-4" /> New purchase order</button>} />

      {suggestions.length > 0 && (
        <div className="card p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div><h2 className="font-bold">Replenishment suggestions</h2><p className="text-xs text-earth-500">Low-stock products, with enough suggested to reach three times the alert level.</p></div>
            <button className="btn-outline px-3 py-1.5" onClick={() => setModal({ type: 'po', prefill: suggestions.map((s) => ({ productId: s.productId, productName: s.productName, quantity: s.suggestedQuantity, unitCost: s.lastUnitCost ?? '' })) })}>Order all suggested</button>
          </div>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((s) => <span key={s.productId} className="chip bg-amber-50 text-amber-800">{s.productName}: {s.sellable} left → order {s.suggestedQuantity}</span>)}
          </div>
        </div>
      )}

      <div className="card p-4">
        <h2 className="mb-3 font-bold">Purchase orders</h2>
        {!pos.content.length ? <EmptyState icon="🧾" title="No purchase orders yet" /> : (
          <div className="overflow-x-auto">
            <table className="table-nt">
              <thead><tr><th>PO</th><th>Supplier</th><th>Status</th><th>Items</th><th>Expected</th><th className="text-right">Cost</th><th></th></tr></thead>
              <tbody>
                {pos.content.map((po) => (
                  <tr key={po.id}>
                    <td className="font-mono font-semibold">{po.poNumber}<span className="block text-xs font-normal text-earth-400">{formatDateTime(po.createdAt)}</span></td>
                    <td>{po.supplierName}</td>
                    <td><span className={`chip ${PO_STATUS[po.status]}`}>{po.status.toLowerCase()}</span></td>
                    <td className="text-xs">{po.items.map((i) => `${i.productName} × ${po.status === 'RECEIVED' ? i.receivedQuantity : i.quantity}`).join(', ')}</td>
                    <td>{po.expectedDate ? formatDate(po.expectedDate) : '—'}</td>
                    <td className="text-right font-semibold">{money(po.totalCost)}</td>
                    <td className="whitespace-nowrap text-right">
                      {po.status === 'DRAFT' && <button className="btn-outline px-3 py-1.5" onClick={() => act(() => storeApi.markOrdered(po.id), 'Marked as sent to supplier')}>Mark ordered</button>}
                      {['DRAFT', 'ORDERED'].includes(po.status) && <button className="btn-primary ml-1 px-3 py-1.5" onClick={() => setModal({ type: 'receive', po })}>Receive</button>}
                      {['DRAFT', 'ORDERED'].includes(po.status) && <button className="btn-ghost ml-1 px-3 py-1.5 text-red-600" onClick={() => act(() => storeApi.cancelPurchaseOrder(po.id), 'Purchase order cancelled')}>Cancel</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={pos.page} totalPages={pos.totalPages} onChange={setPage} />
      </div>

      <div className="card p-4">
        <div className="mb-3 flex items-center justify-between"><h2 className="font-bold">Suppliers</h2>
          <button className="btn-outline px-3 py-1.5" onClick={() => setModal({ type: 'supplier' })}><Plus className="h-4 w-4" /> Add supplier</button></div>
        {!suppliers.length ? <EmptyState icon="🚚" title="No suppliers yet" /> : (
          <div className="overflow-x-auto">
            <table className="table-nt">
              <thead><tr><th>Name</th><th>Contact</th><th>GSTIN</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {suppliers.map((s) => (
                  <tr key={s.id}>
                    <td className="font-semibold">{s.name}</td>
                    <td className="text-sm">{s.contactName}{s.phone && <a className="block text-leaf-700" href={`tel:${s.phone}`}>{s.phone}</a>}</td>
                    <td className="font-mono text-xs">{s.gstin || '—'}</td>
                    <td>{s.active ? <span className="chip bg-leaf-100 text-leaf-800">Active</span> : <span className="chip bg-earth-100 text-earth-500">Inactive</span>}</td>
                    <td className="text-right"><button className="rounded-lg p-2 hover:bg-earth-100" onClick={() => setModal({ type: 'supplier', supplier: s })} aria-label={`Edit ${s.name}`}><Pencil className="h-4 w-4" /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={modal?.type === 'supplier'} onClose={close} title={modal?.supplier ? 'Edit supplier' : 'Add supplier'}>
        {modal?.type === 'supplier' && <SupplierForm supplier={modal.supplier} onSaved={saved} />}
      </Modal>
      <Modal open={modal?.type === 'po'} onClose={close} title="New purchase order" size="max-w-2xl">
        {modal?.type === 'po' && <PoForm suppliers={suppliers} prefill={modal.prefill} onSaved={saved} />}
      </Modal>
      <Modal open={modal?.type === 'receive'} onClose={close} title={`Receive ${modal?.po?.poNumber || ''}`} size="max-w-3xl">
        {modal?.type === 'receive' && <ReceivePo po={modal.po} onSaved={saved} />}
      </Modal>
    </div>
  );
}
