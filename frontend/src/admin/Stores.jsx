import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { MapPin, Pencil, Plus } from 'lucide-react';
import { adminApi } from '../api/services';
import { errorMessage, fieldErrors } from '../api/client';
import { EmptyState, Field, Modal, PageLoader, Spinner, Toggle } from '../components/ui';
import { AdminPageHeader } from './AdminLayout';

const EMPTY = { code: '', name: '', address: '', city: 'Chennai', pincode: '', phone: '', latitude: '', longitude: '', opensAt: '07:00', closesAt: '22:00', acceptingOrders: true, active: true };

function StoreForm({ store, onSaved }) {
  const [f, setF] = useState(store ? { ...EMPTY, ...store, phone: store.phone || '', latitude: store.latitude ?? '', longitude: store.longitude ?? '', opensAt: store.opensAt.slice(0, 5), closesAt: store.closesAt.slice(0, 5) } : EMPTY);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const body = { ...f, latitude: f.latitude === '' ? null : Number(f.latitude), longitude: f.longitude === '' ? null : Number(f.longitude) };
      if (store) await adminApi.updateStore(store.id, body); else await adminApi.createStore(body);
      toast.success('Store saved');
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
        <Field label="Code" error={errors.code}><input className="input uppercase" maxLength={20} required value={f.code} onChange={set('code')} placeholder="CHN-02" /></Field>
        <Field label="Store name" error={errors.name}><input className="input" required value={f.name} onChange={set('name')} /></Field>
        <Field label="Phone" error={errors.phone}><input className="input" inputMode="numeric" maxLength={10} value={f.phone} onChange={set('phone')} /></Field>
      </div>
      <Field label="Address" error={errors.address}><input className="input" required value={f.address} onChange={set('address')} /></Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="City" error={errors.city}><input className="input" required value={f.city} onChange={set('city')} /></Field>
        <Field label="PIN code" error={errors.pincode}><input className="input" maxLength={6} required value={f.pincode} onChange={(e) => setF({ ...f, pincode: e.target.value.replace(/\D/g, '') })} /></Field>
        <Field label="Latitude" error={errors.latitude} hint="From Google Maps: right-click the store → copy coordinates"><input className="input" type="number" step="0.000001" value={f.latitude} onChange={set('latitude')} /></Field>
        <Field label="Longitude" error={errors.longitude}><input className="input" type="number" step="0.000001" value={f.longitude} onChange={set('longitude')} /></Field>
        <Field label="Opens at"><input className="input" type="time" value={f.opensAt} onChange={set('opensAt')} /></Field>
        <Field label="Closes at"><input className="input" type="time" value={f.closesAt} onChange={set('closesAt')} /></Field>
      </div>
      <div className="flex flex-wrap gap-5">
        <Toggle checked={f.acceptingOrders} onChange={(v) => setF({ ...f, acceptingOrders: v })} label="Accepting orders" />
        <Toggle checked={f.active} onChange={(v) => setF({ ...f, active: v })} label="Active" />
      </div>
      <button className="btn-primary w-full" disabled={busy}>{busy && <Spinner className="h-4 w-4 text-white" />} Save store</button>
    </form>
  );
}

export default function Stores() {
  const [stores, setStores] = useState(null);
  const [edit, setEdit] = useState(null);
  const load = useCallback(() => adminApi.stores().then(setStores).catch((e) => toast.error(errorMessage(e))), []);
  useEffect(() => { load(); }, [load]);
  if (!stores) return <PageLoader />;

  return (
    <div>
      <AdminPageHeader title="Dark stores" subtitle="Stores that pick, pack and dispatch orders. Assign PIN codes to a store under Delivery."
        actions={<button className="btn-primary" onClick={() => setEdit({})}><Plus className="h-4 w-4" /> Add store</button>} />
      {!stores.length ? <EmptyState icon="🏬" title="No stores yet" /> : (
        <div className="grid gap-4 md:grid-cols-2">
          {stores.map((s) => (
            <div key={s.id} className="card p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-xs text-earth-400">{s.code}</p>
                  <h2 className="text-lg font-bold">{s.name}</h2>
                  <p className="text-sm text-earth-500">{s.address}, {s.city} - {s.pincode}</p>
                </div>
                <button className="rounded-lg p-2 hover:bg-earth-100" onClick={() => setEdit(s)} aria-label={`Edit ${s.name}`}><Pencil className="h-4 w-4" /></button>
              </div>
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                {!s.active ? <span className="chip bg-red-100 text-red-700">Inactive</span> : s.acceptingOrders ? <span className="chip bg-leaf-100 text-leaf-800">Taking orders</span> : <span className="chip bg-amber-100 text-amber-800">Paused by store</span>}
                <span className="chip bg-earth-100 text-earth-700">{s.zoneCount} PIN codes</span>
                <span className="chip bg-earth-100 text-earth-700">{s.opensAt.slice(0, 5)}-{s.closesAt.slice(0, 5)}</span>
                {s.latitude != null
                  ? <a className="chip bg-sky-100 text-sky-800" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${s.latitude},${s.longitude}`}><MapPin className="h-3 w-3" /> Map</a>
                  : <span className="chip bg-amber-100 text-amber-800">No map location</span>}
              </div>
            </div>
          ))}
        </div>
      )}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Edit store' : 'Add store'} size="max-w-2xl">
        {edit && <StoreForm store={edit.id ? edit : null} onSaved={() => { setEdit(null); load(); }} />}
      </Modal>
    </div>
  );
}
