import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { MapPin, Pause, Play } from 'lucide-react';
import { storeApi } from '../api/services';
import { errorMessage, fieldErrors } from '../api/client';
import { AdminPageHeader } from '../admin/AdminLayout';
import { Field, PageLoader, Spinner } from '../components/ui';
import { useStore } from './StoreLayout';

export default function StoreSettings() {
  const { setStore } = useStore();
  const [store, setLocal] = useState(null);
  const [f, setF] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    storeApi.me().then((s) => {
      setLocal(s);
      setF({ opensAt: s.opensAt.slice(0, 5), closesAt: s.closesAt.slice(0, 5), phone: s.phone || '' });
    }).catch((e) => toast.error(errorMessage(e)));
  }, []);

  const save = async (acceptingOrders) => {
    setBusy(true);
    try {
      const s = await storeApi.updateSettings({ acceptingOrders, opensAt: f.opensAt, closesAt: f.closesAt, phone: f.phone });
      setLocal(s);
      setStore(s);
      setErrors({});
      toast.success(acceptingOrders === store.acceptingOrders ? 'Settings saved' : acceptingOrders ? 'Store is taking orders again' : 'Store paused - no new orders');
    } catch (e) {
      setErrors(fieldErrors(e));
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (!store || !f) return <PageLoader />;

  return (
    <div className="max-w-2xl space-y-5">
      <AdminPageHeader title="Store settings" subtitle={`${store.name} (${store.code})`} />

      <div className={`card flex flex-wrap items-center gap-4 p-5 ${store.acceptingOrders ? '' : 'border-red-200 bg-red-50'}`}>
        <div className="min-w-0 flex-1">
          <h2 className="font-bold">{store.acceptingOrders ? 'Taking new orders' : 'Paused'}</h2>
          <p className="text-sm text-earth-600">
            {store.acceptingOrders
              ? 'Pause during a rush, power cut or staff shortage. Orders already placed are not affected.'
              : `Customers in this store's ${store.zoneCount} PIN codes see a message and cannot check out.`}
          </p>
        </div>
        {store.acceptingOrders
          ? <button className="btn-danger" disabled={busy} onClick={() => save(false)}><Pause className="h-4 w-4" /> Pause orders</button>
          : <button className="btn-primary" disabled={busy} onClick={() => save(true)}><Play className="h-4 w-4" /> Resume orders</button>}
      </div>

      <form className="card space-y-4 p-5" onSubmit={(e) => { e.preventDefault(); save(store.acceptingOrders); }}>
        <h2 className="font-bold">Hours & contact</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Opens at"><input className="input" type="time" value={f.opensAt} onChange={(e) => setF({ ...f, opensAt: e.target.value })} /></Field>
          <Field label="Closes at"><input className="input" type="time" value={f.closesAt} onChange={(e) => setF({ ...f, closesAt: e.target.value })} /></Field>
          <Field label="Store phone" hint="Shown to delivery partners" error={errors.phone}><input className="input" inputMode="numeric" maxLength={10} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, '') })} /></Field>
        </div>
        <button className="btn-primary" disabled={busy}>{busy && <Spinner className="h-4 w-4 text-white" />} Save</button>
      </form>

      <div className="card p-5 text-sm">
        <h2 className="mb-2 font-bold">Location</h2>
        <p>{store.address}, {store.city} - {store.pincode}</p>
        {store.latitude != null
          ? <a className="mt-1 inline-flex items-center gap-1 font-semibold text-leaf-700" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${store.latitude},${store.longitude}`}><MapPin className="h-4 w-4" /> View on map</a>
          : <p className="text-amber-700">No map location set. Ask the admin to add it so partners are matched by distance.</p>}
        <p className="mt-2 text-xs text-earth-400">The address, map location and delivery PIN codes are managed by the admin.</p>
      </div>
    </div>
  );
}
