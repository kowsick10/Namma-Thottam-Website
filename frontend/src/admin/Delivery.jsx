import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { adminApi } from '../api/services';
import { errorMessage, fieldErrors } from '../api/client';
import { ConfirmDialog, Field, Modal, PageLoader, Spinner, Toggle } from '../components/ui';
import { formatTime, money } from '../utils/format';
import { AdminPageHeader } from './AdminLayout';

const EMPTY_ZONE = { pincode: '', areaName: '', district: '', serviceable: true, sameDayAvailable: true, sameDayCutoff: '16:00', deliveryCharge: 30, freeDeliveryAbove: 499, minOrderAmount: 99 };
const EMPTY_SLOT = { label: '', startTime: '10:00', endTime: '13:00', maxOrders: 40, active: true };
const hhmm = (t) => (t ? t.slice(0, 5) : '');

function ZoneForm({ zone, onSaved, onClose }) {
  const [f, setF] = useState({ ...zone, storeId: zone.storeId ?? '', sameDayCutoff: hhmm(zone.sameDayCutoff) });
  const [stores, setStores] = useState([]);
  useEffect(() => { adminApi.stores().then(setStores).catch(() => {}); }, []);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const body = { ...f, deliveryCharge: Number(f.deliveryCharge), freeDeliveryAbove: Number(f.freeDeliveryAbove), minOrderAmount: Number(f.minOrderAmount), storeId: f.storeId === '' ? null : Number(f.storeId) };
      if (zone.id) await adminApi.updateZone(zone.id, body);
      else await adminApi.createZone(body);
      toast.success('Delivery zone saved');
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
        <Field label="PIN code" error={errors.pincode}><input className="input" maxLength={6} value={f.pincode} onChange={(e) => setF({ ...f, pincode: e.target.value.replace(/\D/g, '') })} /></Field>
        <Field label="Area name" error={errors.areaName}><input className="input" value={f.areaName} onChange={set('areaName')} /></Field>
        <Field label="District" error={errors.district}><input className="input" value={f.district} onChange={set('district')} /></Field>
        <Field label="Delivery charge (₹)"><input className="input" type="number" min="0" value={f.deliveryCharge} onChange={set('deliveryCharge')} /></Field>
        <Field label="Free delivery above (₹)"><input className="input" type="number" min="0" value={f.freeDeliveryAbove} onChange={set('freeDeliveryAbove')} /></Field>
        <Field label="Minimum order (₹)"><input className="input" type="number" min="0" value={f.minOrderAmount} onChange={set('minOrderAmount')} /></Field>
        <Field label="Served by store" hint="Orders for this PIN code go to this dark store"><select className="input" value={f.storeId} onChange={set('storeId')}><option value="">{stores.length === 1 ? 'Default store' : 'Choose a store'}</option>{stores.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}</select></Field>
        <Field label="Same-day cutoff time" hint="Orders after this get next-day slots"><input className="input" type="time" value={f.sameDayCutoff} onChange={set('sameDayCutoff')} /></Field>
      </div>
      <div className="flex flex-wrap gap-5">
        <Toggle checked={f.serviceable} onChange={(v) => setF({ ...f, serviceable: v })} label="Serviceable" />
        <Toggle checked={f.sameDayAvailable} onChange={(v) => setF({ ...f, sameDayAvailable: v })} label="Same-day delivery" />
      </div>
      <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={busy}>{busy && <Spinner className="h-4 w-4 text-white" />} Save</button></div>
    </form>
  );
}

function SlotForm({ slot, onSaved, onClose }) {
  const [f, setF] = useState({ ...slot, startTime: hhmm(slot.startTime), endTime: hhmm(slot.endTime) });
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (f.endTime <= f.startTime) return toast.error('End time must be after start time');
    setBusy(true);
    try {
      const body = { ...f, label: f.label || `${formatTime(f.startTime)} - ${formatTime(f.endTime)}`, maxOrders: Number(f.maxOrders) };
      if (slot.id) await adminApi.updateSlot(slot.id, body);
      else await adminApi.createSlot(body);
      toast.success('Slot saved');
      onSaved();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
    return undefined;
  };
  return (
    <form onSubmit={submit} className="space-y-3">
      <Field label="Label" hint="e.g. Morning 7 AM - 10 AM (auto-filled if empty)"><input className="input" value={f.label} onChange={(e) => setF({ ...f, label: e.target.value })} /></Field>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Start"><input className="input" type="time" value={f.startTime} onChange={(e) => setF({ ...f, startTime: e.target.value })} /></Field>
        <Field label="End"><input className="input" type="time" value={f.endTime} onChange={(e) => setF({ ...f, endTime: e.target.value })} /></Field>
        <Field label="Max orders"><input className="input" type="number" min="1" value={f.maxOrders} onChange={(e) => setF({ ...f, maxOrders: e.target.value })} /></Field>
      </div>
      <Toggle checked={f.active} onChange={(v) => setF({ ...f, active: v })} label="Active" />
      <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={busy}>{busy && <Spinner className="h-4 w-4 text-white" />} Save</button></div>
    </form>
  );
}

export default function Delivery() {
  const [zones, setZones] = useState(null);
  const [slots, setSlots] = useState(null);
  const [zoneEdit, setZoneEdit] = useState(null);
  const [slotEdit, setSlotEdit] = useState(null);
  const [deleting, setDeleting] = useState(null); // { type, item }
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    adminApi.zones().then(setZones).catch((e) => toast.error(errorMessage(e)));
    adminApi.slots().then(setSlots).catch((e) => toast.error(errorMessage(e)));
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const remove = async () => {
    setBusy(true);
    try {
      if (deleting.type === 'zone') await adminApi.deleteZone(deleting.item.id);
      else await adminApi.deleteSlot(deleting.item.id);
      toast.success('Deleted');
      setDeleting(null);
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (!zones || !slots) return <PageLoader />;

  return (
    <div className="space-y-6">
      <AdminPageHeader title="Delivery management" subtitle="Serviceable PIN codes, same-day cutoffs, charges and delivery slots" />

      <section className="card overflow-hidden">
        <div className="flex items-center justify-between p-4">
          <h2 className="font-bold">Delivery zones (PIN codes)</h2>
          <button className="btn-primary" onClick={() => setZoneEdit({ ...EMPTY_ZONE })}><Plus className="h-4 w-4" /> Add PIN code</button>
        </div>
        <div className="overflow-x-auto">
          <table className="table-nt">
            <thead><tr><th>PIN</th><th>Area</th><th>District</th><th>Serviceable</th><th>Same day</th><th>Cutoff</th><th>Charge</th><th>Free above</th><th>Min order</th><th /></tr></thead>
            <tbody>
              {zones.map((z) => (
                <tr key={z.id}>
                  <td className="font-semibold">{z.pincode}</td><td>{z.areaName}{z.storeName && <span className="block text-xs text-earth-400">{z.storeName}</span>}</td><td>{z.district}</td>
                  <td>{z.serviceable ? <span className="chip bg-leaf-100 text-leaf-800">Yes</span> : <span className="chip bg-red-100 text-red-700">No</span>}</td>
                  <td>{z.sameDayAvailable ? <span className="chip bg-amber-100 text-amber-800">⚡ Yes</span> : <span className="chip bg-earth-100 text-earth-500">No</span>}</td>
                  <td>{formatTime(z.sameDayCutoff)}</td><td>{money(z.deliveryCharge)}</td><td>{money(z.freeDeliveryAbove)}</td><td>{money(z.minOrderAmount)}</td>
                  <td className="whitespace-nowrap text-right">
                    <button className="rounded-lg p-2 hover:bg-earth-100" onClick={() => setZoneEdit(z)} aria-label="Edit"><Pencil className="h-4 w-4" /></button>
                    <button className="rounded-lg p-2 text-red-600 hover:bg-red-50" onClick={() => setDeleting({ type: 'zone', item: z })} aria-label="Delete"><Trash2 className="h-4 w-4" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card overflow-hidden">
        <div className="flex items-center justify-between p-4">
          <div><h2 className="font-bold">Delivery slots</h2><p className="text-xs text-earth-500">Same-day slots close automatically when preparation time is not enough or the zone cutoff has passed.</p></div>
          <button className="btn-primary" onClick={() => setSlotEdit({ ...EMPTY_SLOT })}><Plus className="h-4 w-4" /> Add slot</button>
        </div>
        <table className="table-nt">
          <thead><tr><th>Label</th><th>Time</th><th>Capacity / day</th><th>Status</th><th /></tr></thead>
          <tbody>
            {slots.map((s) => (
              <tr key={s.id}>
                <td className="font-semibold">{s.label}</td><td>{formatTime(s.startTime)} - {formatTime(s.endTime)}</td><td>{s.maxOrders} orders</td>
                <td>{s.active ? <span className="chip bg-leaf-100 text-leaf-800">Active</span> : <span className="chip bg-earth-100 text-earth-500">Inactive</span>}</td>
                <td className="whitespace-nowrap text-right">
                  <button className="rounded-lg p-2 hover:bg-earth-100" onClick={() => setSlotEdit(s)} aria-label="Edit"><Pencil className="h-4 w-4" /></button>
                  <button className="rounded-lg p-2 text-red-600 hover:bg-red-50" onClick={() => setDeleting({ type: 'slot', item: s })} aria-label="Delete"><Trash2 className="h-4 w-4" /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <Modal open={!!zoneEdit} onClose={() => setZoneEdit(null)} title={zoneEdit?.id ? `Edit ${zoneEdit.pincode}` : 'Add PIN code'} size="max-w-2xl">
        {zoneEdit && <ZoneForm zone={zoneEdit} onClose={() => setZoneEdit(null)} onSaved={() => { setZoneEdit(null); load(); }} />}
      </Modal>
      <Modal open={!!slotEdit} onClose={() => setSlotEdit(null)} title={slotEdit?.id ? 'Edit slot' : 'Add slot'}>
        {slotEdit && <SlotForm slot={slotEdit} onClose={() => setSlotEdit(null)} onSaved={() => { setSlotEdit(null); load(); }} />}
      </Modal>
      <ConfirmDialog open={!!deleting} danger busy={busy} confirmLabel="Delete" onConfirm={remove} onClose={() => setDeleting(null)}
        title={deleting?.type === 'zone' ? `Delete PIN code ${deleting?.item.pincode}?` : 'Delete slot?'}
        message={deleting?.type === 'zone' ? 'Customers in this PIN code will no longer be able to order. You can instead mark it not serviceable.' : 'Slots used by existing orders cannot be deleted - mark them inactive instead.'} />
    </div>
  );
}
