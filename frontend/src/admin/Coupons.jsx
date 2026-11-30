import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { adminApi } from '../api/services';
import { errorMessage, fieldErrors } from '../api/client';
import { ConfirmDialog, Field, Modal, PageLoader, Spinner, Toggle } from '../components/ui';
import { formatDate, money } from '../utils/format';
import { AdminPageHeader } from './AdminLayout';

const EMPTY = { code: '', description: '', discountType: 'PERCENT', discountValue: 10, minOrderAmount: 0, maxDiscount: '', validFrom: '', validTo: '', usageLimit: '', active: true };
const toInput = (v) => (v ? v.slice(0, 16) : '');

function CouponForm({ coupon, onSaved, onClose }) {
  const [f, setF] = useState({ ...EMPTY, ...coupon, maxDiscount: coupon.maxDiscount ?? '', usageLimit: coupon.usageLimit ?? '', validFrom: toInput(coupon.validFrom), validTo: toInput(coupon.validTo) });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const body = {
      code: f.code.trim().toUpperCase(), description: f.description, discountType: f.discountType,
      discountValue: Number(f.discountValue), minOrderAmount: Number(f.minOrderAmount || 0),
      maxDiscount: f.maxDiscount === '' ? null : Number(f.maxDiscount), validFrom: f.validFrom || null, validTo: f.validTo || null,
      usageLimit: f.usageLimit === '' ? null : Number(f.usageLimit), active: f.active,
    };
    try {
      if (coupon.id) await adminApi.updateCoupon(coupon.id, body);
      else await adminApi.createCoupon(body);
      toast.success('Coupon saved');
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
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Code" error={errors.code}><input className="input uppercase" value={f.code} onChange={set('code')} /></Field>
        <Field label="Type"><select className="input" value={f.discountType} onChange={set('discountType')}><option value="PERCENT">Percentage (%)</option><option value="FLAT">Flat (₹)</option></select></Field>
        <Field label={f.discountType === 'PERCENT' ? 'Discount %' : 'Discount ₹'} error={errors.discountValue}><input className="input" type="number" min="1" step="0.01" value={f.discountValue} onChange={set('discountValue')} /></Field>
        <Field label="Min order (₹)"><input className="input" type="number" min="0" value={f.minOrderAmount} onChange={set('minOrderAmount')} /></Field>
        <Field label="Max discount (₹)" hint="For % coupons; empty = no cap"><input className="input" type="number" min="0" value={f.maxDiscount} onChange={set('maxDiscount')} /></Field>
        <Field label="Usage limit" hint="Empty = unlimited"><input className="input" type="number" min="1" value={f.usageLimit} onChange={set('usageLimit')} /></Field>
        <Field label="Valid from"><input className="input" type="datetime-local" value={f.validFrom} onChange={set('validFrom')} /></Field>
        <Field label="Valid to"><input className="input" type="datetime-local" value={f.validTo} onChange={set('validTo')} /></Field>
      </div>
      <Field label="Description (shown to customers)"><input className="input" value={f.description || ''} onChange={set('description')} /></Field>
      <Toggle checked={f.active} onChange={(v) => setF({ ...f, active: v })} label="Active" />
      <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={busy}>{busy && <Spinner className="h-4 w-4 text-white" />} Save</button></div>
    </form>
  );
}

export default function Coupons() {
  const [list, setList] = useState(null);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => adminApi.coupons().then(setList).catch((e) => toast.error(errorMessage(e))), []);
  useEffect(() => { load(); }, [load]);

  const remove = async () => {
    setBusy(true);
    try {
      await adminApi.deleteCoupon(deleting.id);
      toast.success('Coupon deleted');
      setDeleting(null);
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (!list) return <PageLoader />;
  return (
    <div>
      <AdminPageHeader title="Coupons & discounts" actions={<button className="btn-primary" onClick={() => setEditing({ ...EMPTY })}><Plus className="h-4 w-4" /> New coupon</button>} />
      <div className="card overflow-x-auto">
        <table className="table-nt">
          <thead><tr><th>Code</th><th>Discount</th><th>Min order</th><th>Validity</th><th>Used</th><th>Status</th><th /></tr></thead>
          <tbody>
            {list.map((c) => (
              <tr key={c.id}>
                <td><p className="font-bold tracking-wide">{c.code}</p><p className="max-w-xs truncate text-xs text-earth-400">{c.description}</p></td>
                <td>{c.discountType === 'PERCENT' ? `${Number(c.discountValue)}%` : money(c.discountValue)}{c.maxDiscount && <p className="text-xs text-earth-400">max {money(c.maxDiscount)}</p>}</td>
                <td>{money(c.minOrderAmount)}</td>
                <td className="whitespace-nowrap text-xs">{formatDate(c.validFrom)} → {formatDate(c.validTo)}</td>
                <td>{c.usedCount}{c.usageLimit ? ` / ${c.usageLimit}` : ''}</td>
                <td>{c.active ? <span className="chip bg-leaf-100 text-leaf-800">Active</span> : <span className="chip bg-earth-100 text-earth-500">Off</span>}</td>
                <td className="whitespace-nowrap text-right">
                  <button className="rounded-lg p-2 hover:bg-earth-100" onClick={() => setEditing(c)} aria-label="Edit"><Pencil className="h-4 w-4" /></button>
                  <button className="rounded-lg p-2 text-red-600 hover:bg-red-50" onClick={() => setDeleting(c)} aria-label="Delete"><Trash2 className="h-4 w-4" /></button>
                </td>
              </tr>
            ))}
            {list.length === 0 && <tr><td colSpan={7} className="py-10 text-center text-earth-400">No coupons yet</td></tr>}
          </tbody>
        </table>
      </div>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? `Edit ${editing.code}` : 'New coupon'} size="max-w-2xl">
        {editing && <CouponForm coupon={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
      </Modal>
      <ConfirmDialog open={!!deleting} danger busy={busy} title={`Delete ${deleting?.code}?`} message="Customers will no longer be able to use this code." confirmLabel="Delete" onConfirm={remove} onClose={() => setDeleting(null)} />
    </div>
  );
}
