import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Layers, PackagePlus, ScanLine, Search, SlidersHorizontal } from 'lucide-react';
import { storeApi } from '../api/services';
import { errorMessage, fieldErrors } from '../api/client';
import { AdminPageHeader } from '../admin/AdminLayout';
import { EmptyState, Field, Modal, PageLoader, Pagination, Spinner } from '../components/ui';
import { formatDate, formatDateTime, isoDate } from '../utils/format';

const MOVEMENT_LABEL = { RECEIVED: 'Received', PICKED: 'Packed for order', RETURNED: 'Returned', DAMAGED: 'Damaged', EXPIRED: 'Expired', ADJUSTMENT: 'Count correction' };

function expiryChip(b) {
  if (!b.expiryDate) return <span className="chip bg-earth-100 text-earth-600">No expiry</span>;
  if (b.expired) return <span className="chip bg-red-100 text-red-700">Expired {formatDate(b.expiryDate, { day: 'numeric', month: 'short' })}</span>;
  if (b.daysToExpiry <= 3) return <span className="chip bg-amber-100 text-amber-800">{b.daysToExpiry === 0 ? 'Expires today' : `${b.daysToExpiry} day${b.daysToExpiry > 1 ? 's' : ''} left`}</span>;
  return <span className="chip bg-leaf-100 text-leaf-800">Exp {formatDate(b.expiryDate, { day: 'numeric', month: 'short', year: '2-digit' })}</span>;
}

function ReceiveForm({ product, onDone }) {
  const [f, setF] = useState({ quantity: '', batchCode: '', expiryDate: '', unitCost: '', note: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const b = await storeApi.receive({
        productId: product.productId, quantity: Number(f.quantity), batchCode: f.batchCode || null,
        expiryDate: f.expiryDate || null, unitCost: f.unitCost === '' ? null : Number(f.unitCost), note: f.note || null,
      });
      toast.success(`Received ${b.quantityReceived} × ${product.productName} (batch ${b.batchCode})`);
      onDone();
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
        <Field label="Quantity received" error={errors.quantity}><input className="input" type="number" min="1" required value={f.quantity} onChange={set('quantity')} autoFocus /></Field>
        <Field label="Expiry / best before" hint="Leave empty for non-perishables" error={errors.expiryDate}><input className="input" type="date" min={isoDate()} value={f.expiryDate} onChange={set('expiryDate')} /></Field>
        <Field label="Batch / lot code" hint="Auto-generated if empty"><input className="input uppercase" maxLength={40} value={f.batchCode} onChange={set('batchCode')} /></Field>
        <Field label="Cost per unit (₹)"><input className="input" type="number" min="0" step="0.01" value={f.unitCost} onChange={set('unitCost')} /></Field>
      </div>
      <Field label="Note"><input className="input" maxLength={255} value={f.note} onChange={set('note')} placeholder="e.g. Morning delivery from farm" /></Field>
      <button className="btn-primary w-full" disabled={busy}>{busy && <Spinner className="h-4 w-4 text-white" />} Add to stock</button>
    </form>
  );
}

function AdjustForm({ product, batches, preset, onDone }) {
  const [f, setF] = useState({ type: preset?.type || 'DAMAGED', batchId: preset?.batchId ? String(preset.batchId) : '', quantity: preset?.quantity ? String(preset.quantity) : '', reason: preset?.reason || '' });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const live = batches.filter((b) => b.quantityRemaining > 0);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await storeApi.adjust({ productId: product.productId, batchId: f.batchId ? Number(f.batchId) : null, type: f.type, quantity: Number(f.quantity), reason: f.reason });
      toast.success('Stock updated');
      onDone();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Type">
          <select className="input" value={f.type} onChange={set('type')}>
            <option value="DAMAGED">Damaged - remove units</option>
            <option value="EXPIRED">Expired - remove units</option>
            <option value="ADJUSTMENT">Count correction (+ / -)</option>
          </select>
        </Field>
        <Field label={f.type === 'ADJUSTMENT' ? 'Change (e.g. -2 or 3)' : 'Units to remove'}>
          <input className="input" type="number" min={f.type === 'ADJUSTMENT' ? undefined : 1} required value={f.quantity} onChange={set('quantity')} />
        </Field>
      </div>
      <Field label="Batch" hint={f.type === 'EXPIRED' ? 'Required for expired stock' : 'Optional: choose the batch the units belong to'}>
        <select className="input" value={f.batchId} onChange={set('batchId')} required={f.type === 'EXPIRED'}>
          <option value="">{f.type === 'EXPIRED' ? 'Choose batch' : 'Untracked stock / not sure'}</option>
          {live.map((b) => <option key={b.id} value={b.id}>{b.batchCode} · {b.quantityRemaining} left{b.expiryDate ? ` · exp ${b.expiryDate}` : ''}</option>)}
        </select>
      </Field>
      <Field label="Reason"><input className="input" required maxLength={255} value={f.reason} onChange={set('reason')} placeholder="e.g. Packet torn while unloading" /></Field>
      <button className="btn-primary w-full" disabled={busy}>{busy && <Spinner className="h-4 w-4 text-white" />} Save</button>
    </form>
  );
}

function ProductPanel({ product, mode, preset, onClose, onChanged }) {
  const [batches, setBatches] = useState(null);
  const [view, setView] = useState(mode);
  const load = useCallback(() => storeApi.batches(product.productId).then(setBatches).catch((e) => toast.error(errorMessage(e))), [product.productId]);
  useEffect(() => { load(); }, [load]);
  const done = () => { load(); onChanged(); setView('batches'); };
  return (
    <Modal open onClose={onClose} title={product.productName} size="max-w-2xl">
      <div className="mb-4 flex flex-wrap gap-2 text-sm" role="tablist">
        {[['batches', 'Batches'], ['receive', 'Receive stock'], ['adjust', 'Write off / correct']].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={view === k} onClick={() => setView(k)} className={`rounded-lg px-3 py-1.5 font-semibold ${view === k ? 'bg-leaf-600 text-white' : 'bg-earth-100 text-earth-700'}`}>{l}</button>
        ))}
      </div>
      {view === 'receive' && <ReceiveForm product={product} onDone={done} />}
      {view === 'adjust' && (batches ? <AdjustForm product={product} batches={batches} preset={preset} onDone={done} /> : <PageLoader />)}
      {view === 'batches' && (!batches ? <PageLoader /> : !batches.length ? (
        <EmptyState icon="📦" title="No batches yet" message="Stock loaded before batch tracking is untracked. Receive new stock to start tracking expiry." />
      ) : (
        <div className="overflow-x-auto">
          <table className="table-nt">
            <thead><tr><th>Batch</th><th>Left / received</th><th>Expiry</th><th>Received</th><th>PO</th></tr></thead>
            <tbody>
              {batches.map((b) => (
                <tr key={b.id} className={b.quantityRemaining === 0 ? 'opacity-50' : ''}>
                  <td className="font-mono font-semibold">{b.batchCode}</td>
                  <td>{b.quantityRemaining} / {b.quantityReceived}</td>
                  <td>{expiryChip(b)}</td>
                  <td className="whitespace-nowrap text-xs">{formatDateTime(b.receivedAt)}</td>
                  <td className="text-xs">{b.poNumber || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </Modal>
  );
}

function StockTab({ lowOnlyInitial, onOpen, reloadKey }) {
  const [filters, setFilters] = useState({ q: '', lowOnly: lowOnlyInitial, page: 0 });
  const [search, setSearch] = useState('');
  const [result, setResult] = useState(null);
  const load = useCallback(() => storeApi.stock({ q: filters.q || undefined, lowOnly: filters.lowOnly, page: filters.page })
    .then(setResult).catch((e) => toast.error(errorMessage(e))), [filters]);
  useEffect(() => { load(); }, [load, reloadKey]);

  const saveThreshold = async (item, value) => {
    if (String(item.lowStockThreshold) === value || !(Number(value) >= 0)) return;
    try {
      await storeApi.setThreshold(item.productId, Number(value));
      toast.success('Alert level saved');
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <div className="card p-4">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <form className="relative min-w-52 flex-1" onSubmit={(e) => { e.preventDefault(); setFilters({ ...filters, q: search, page: 0 }); }}>
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-earth-400" aria-hidden="true" />
          <input className="input pl-9" placeholder="Search products" aria-label="Search products" value={search} onChange={(e) => setSearch(e.target.value)} />
        </form>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={filters.lowOnly} onChange={(e) => setFilters({ ...filters, lowOnly: e.target.checked, page: 0 })} /> Low stock only</label>
      </div>
      {!result ? <PageLoader /> : !result.content.length ? <EmptyState icon="🌱" title="No products match" /> : (
        <div className="overflow-x-auto">
          <table className="table-nt">
            <thead><tr><th>Product</th><th>Sellable</th><th>On shelf (batches)</th><th>Next expiry</th><th>Alert at</th><th></th></tr></thead>
            <tbody>
              {result.content.map((i) => (
                <tr key={i.productId} className={i.lowStock ? 'bg-amber-50/50' : ''}>
                  <td><p className="font-semibold">{i.productName}</p><p className="font-mono text-xs text-earth-400">{i.barcode || 'no barcode'} · {i.categoryName}</p></td>
                  <td>{i.sellable === 0 ? <span className="chip bg-red-100 text-red-700">Out</span> : <b className={i.lowStock ? 'text-amber-700' : ''}>{i.sellable}</b>}</td>
                  <td>{i.batchCount ? `${i.batchedUnits} in ${i.batchCount} batch${i.batchCount > 1 ? 'es' : ''}` : <span className="text-xs text-earth-400">untracked</span>}</td>
                  <td>{i.nextExpiry ? formatDate(i.nextExpiry, { day: 'numeric', month: 'short' }) : '—'}</td>
                  <td><input className="input w-20 py-1.5 text-center" type="number" min="0" defaultValue={i.lowStockThreshold} aria-label={`Low stock alert level for ${i.productName}`} onBlur={(e) => saveThreshold(i, e.target.value)} /></td>
                  <td className="whitespace-nowrap text-right">
                    <button className="btn-ghost px-2 py-1.5" onClick={() => onOpen(i, 'receive')} title="Receive stock"><PackagePlus className="h-4 w-4" /><span className="sr-only">Receive stock</span></button>
                    <button className="btn-ghost px-2 py-1.5" onClick={() => onOpen(i, 'adjust')} title="Write off / correct"><SlidersHorizontal className="h-4 w-4" /><span className="sr-only">Write off or correct</span></button>
                    <button className="btn-ghost px-2 py-1.5" onClick={() => onOpen(i, 'batches')} title="Batches"><Layers className="h-4 w-4" /><span className="sr-only">Batches</span></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {result && <Pagination page={result.page} totalPages={result.totalPages} onChange={(page) => setFilters({ ...filters, page })} />}
      <p className="mt-3 text-xs text-earth-400">Sellable = what customers can buy now. On shelf = units still in batches, including units reserved for orders that are not packed yet.</p>
    </div>
  );
}

function ExpiryTab({ onOpen, reloadKey }) {
  const [days, setDays] = useState(7);
  const [list, setList] = useState(null);
  useEffect(() => { storeApi.expiring(days).then(setList).catch((e) => toast.error(errorMessage(e))); }, [days, reloadKey]);
  return (
    <div className="card p-4">
      <div className="mb-3 flex items-center gap-2 text-sm">
        Batches expiring within
        <select className="input w-auto py-1.5" value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Days">
          {[3, 7, 14, 30].map((d) => <option key={d} value={d}>{d} days</option>)}
        </select>
        <span className="text-earth-400">(and anything already expired)</span>
      </div>
      {!list ? <PageLoader /> : !list.length ? <EmptyState icon="✅" title="Nothing expiring" message="Batches are picked first-expired-first-out automatically." /> : (
        <div className="overflow-x-auto">
          <table className="table-nt">
            <thead><tr><th>Product</th><th>Batch</th><th>Units left</th><th>Expiry</th><th></th></tr></thead>
            <tbody>
              {list.map((b) => (
                <tr key={b.id} className={b.expired ? 'bg-red-50/60' : ''}>
                  <td className="font-semibold">{b.productName}</td>
                  <td className="font-mono">{b.batchCode}</td>
                  <td>{b.quantityRemaining}</td>
                  <td>{expiryChip(b)}</td>
                  <td className="text-right">
                    {b.expired && (
                      <button className="btn-danger px-3 py-1.5" onClick={() => onOpen({ productId: b.productId, productName: b.productName }, 'adjust',
                        { type: 'EXPIRED', batchId: b.id, quantity: b.quantityRemaining, reason: `Batch ${b.batchCode} expired` })}>Write off</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-3 text-xs text-earth-400">Expired batches are never suggested for picking. Remove them from the shelf and write them off here.</p>
    </div>
  );
}

function MovementsTab({ reloadKey }) {
  const [type, setType] = useState('');
  const [page, setPage] = useState(0);
  const [result, setResult] = useState(null);
  useEffect(() => { storeApi.movements({ type: type || undefined, page }).then(setResult).catch((e) => toast.error(errorMessage(e))); }, [type, page, reloadKey]);
  return (
    <div className="card p-4">
      <select className="input mb-3 w-auto" value={type} onChange={(e) => { setType(e.target.value); setPage(0); }} aria-label="Movement type">
        <option value="">All movements</option>
        {Object.entries(MOVEMENT_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
      </select>
      {!result ? <PageLoader /> : !result.content.length ? <EmptyState icon="📒" title="No stock movements yet" /> : (
        <div className="overflow-x-auto">
          <table className="table-nt">
            <thead><tr><th>When</th><th>Product</th><th>Type</th><th className="text-right">Units</th><th>Batch</th><th>Reason / ref</th><th>By</th></tr></thead>
            <tbody>
              {result.content.map((m) => (
                <tr key={m.id}>
                  <td className="whitespace-nowrap text-xs">{formatDateTime(m.createdAt)}</td>
                  <td>{m.productName}</td>
                  <td>{MOVEMENT_LABEL[m.type]}</td>
                  <td className={`text-right font-bold ${m.quantity < 0 ? 'text-red-600' : 'text-leaf-700'}`}>{m.quantity > 0 ? `+${m.quantity}` : m.quantity}</td>
                  <td className="font-mono text-xs">{m.batchCode || '—'}</td>
                  <td className="text-xs">{m.reason}{m.reference && <span className="block font-mono text-earth-400">{m.reference}</span>}</td>
                  <td className="text-xs">{m.userName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {result && <Pagination page={result.page} totalPages={result.totalPages} onChange={setPage} />}
    </div>
  );
}

export default function StoreStock() {
  const [params] = useSearchParams();
  const [tab, setTab] = useState(params.get('tab') || 'stock');
  const [panel, setPanel] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [code, setCode] = useState('');
  const open = (product, mode, preset) => setPanel({ product, mode, preset });

  const scan = async (e) => {
    e.preventDefault();
    if (!code.trim()) return;
    try {
      const p = await storeApi.scan(code.trim());
      setCode('');
      open({ productId: p.productId, productName: p.productName }, 'receive');
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <div>
      <AdminPageHeader title="Stock & expiry" subtitle="Receive stock, track batches, write off damaged or expired units"
        actions={(
          <form onSubmit={scan} className="relative">
            <ScanLine className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-earth-400" aria-hidden="true" />
            <input className="input w-64 pl-9 font-mono" placeholder="Scan barcode to receive" aria-label="Scan barcode to receive stock" value={code} onChange={(e) => setCode(e.target.value)} />
          </form>
        )} />
      <div className="mb-4 flex gap-2 text-sm" role="tablist">
        {[['stock', 'Stock'], ['expiry', 'Expiry watch'], ['movements', 'Movement log']].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`rounded-xl px-4 py-2 font-semibold ${tab === k ? 'bg-earth-800 text-white' : 'bg-white text-earth-700'}`}>{l}</button>
        ))}
      </div>
      {tab === 'stock' && <StockTab lowOnlyInitial={params.get('lowOnly') === 'true'} onOpen={open} reloadKey={reloadKey} />}
      {tab === 'expiry' && <ExpiryTab onOpen={open} reloadKey={reloadKey} />}
      {tab === 'movements' && <MovementsTab reloadKey={reloadKey} />}
      {panel && <ProductPanel {...panel} onClose={() => setPanel(null)} onChanged={() => setReloadKey((k) => k + 1)} />}
    </div>
  );
}
