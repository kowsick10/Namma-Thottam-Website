import { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Banknote, CheckCircle2, MapPin, Navigation, Package, Phone, Store } from 'lucide-react';
import { partnerApi } from '../api/services';
import { errorMessage } from '../api/client';
import { Field, Spinner } from '../components/ui';
import { chime, directionsUrl, usePolling } from '../hooks/usePolling';
import { formatDate, money } from '../utils/format';
import { currentPosition, usePartner } from './PartnerLayout';

const GPS_TEXT = {
  on: 'Location sharing on', waiting: 'Getting your location…', denied: 'Location permission denied - allow it in browser settings so orders can reach you',
  error: 'Could not read GPS - check location is switched on', unsupported: 'This browser cannot share location',
};

function OnlineSwitch() {
  const { profile, setProfile, gps } = usePartner();
  const [busy, setBusy] = useState(false);
  const toggle = async () => {
    setBusy(true);
    try {
      setProfile(await partnerApi.setOnline(!profile.online));
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className={`card p-4 ${profile.online ? 'border-leaf-300 bg-leaf-50' : ''}`}>
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-bold">{profile.online ? 'You are online' : 'You are offline'}</p>
          <p className="text-xs text-earth-500">{profile.online ? 'New deliveries near your store will appear here.' : 'Go online when you are ready to deliver.'}</p>
        </div>
        <button onClick={toggle} disabled={busy || !profile.canWork} role="switch" aria-checked={profile.online} aria-label="Online"
          className={`relative h-9 w-16 rounded-full transition ${profile.online ? 'bg-leaf-600' : 'bg-earth-300'} disabled:opacity-50`}>
          <span className={`absolute top-1 h-7 w-7 rounded-full bg-white shadow transition ${profile.online ? 'left-8' : 'left-1'}`} />
        </button>
      </div>
      {profile.online && gps !== 'on' && <p className={`mt-2 text-xs ${gps === 'waiting' ? 'text-earth-500' : 'text-red-700'}`}>{GPS_TEXT[gps]}</p>}
      {profile.online && gps === 'on' && <p className="mt-2 flex items-center gap-1 text-xs text-leaf-700"><MapPin className="h-3 w-3" /> {GPS_TEXT.on}</p>}
    </div>
  );
}

function KycBanner({ profile }) {
  if (profile.canWork) return null;
  const rejected = profile.kycStatus === 'REJECTED';
  return (
    <div className={`rounded-2xl p-4 text-sm ${rejected ? 'bg-red-50 text-red-800' : 'bg-amber-50 text-amber-900'}`}>
      <p className="font-bold">{rejected ? 'Documents need attention' : profile.kycStatus === 'APPROVED' ? 'Waiting for store assignment' : 'Verification in progress'}</p>
      <p className="mt-1">{rejected ? (profile.kycNote || 'Please correct your details.') : 'Our team is checking your licence, vehicle and bank details. You can go online once approved.'}</p>
      {rejected && <Link to="/partner/profile" className="mt-2 inline-block font-semibold underline">Update details</Link>}
    </div>
  );
}

function OfferCard({ task, onChange }) {
  const [busy, setBusy] = useState('');
  const act = async (key, fn, msg) => {
    setBusy(key);
    try { const r = await fn(); toast.success(msg || r?.message || 'Done'); onChange(); } catch (e) { toast.error(errorMessage(e)); onChange(); } finally { setBusy(''); }
  };
  return (
    <div className="card overflow-hidden border-2 border-sun-400">
      <div className="bg-sun-400/20 px-4 py-2 text-sm font-bold">New delivery request</div>
      <div className="space-y-2 p-4 text-sm">
        <p className="flex items-center gap-2"><Store className="h-4 w-4 text-earth-500" aria-hidden="true" /> Pick up: <b>{task.store?.name}</b></p>
        <p className="flex items-center gap-2"><MapPin className="h-4 w-4 text-earth-500" aria-hidden="true" /> Drop: <b>{task.deliveryAddress}</b></p>
        <p className="flex items-center gap-2"><Package className="h-4 w-4 text-earth-500" aria-hidden="true" /> {task.itemCount} items · {task.paymentMethod === 'COD' ? `collect ${money(task.collectAmount)} cash` : 'prepaid'}</p>
        <p className="text-lg font-extrabold text-leaf-700">You earn {money(task.estimatedEarning)}</p>
        <p className="text-xs text-earth-500">Take your time to decide. Declining has no penalty.</p>
        <div className="flex gap-2 pt-1">
          <button className="btn-ghost flex-1 border border-earth-200" disabled={!!busy} onClick={() => act('reject', () => partnerApi.reject(task.assignmentId))}>{busy === 'reject' && <Spinner className="h-4 w-4" />} Decline</button>
          <button className="btn-primary flex-1" disabled={!!busy} onClick={() => act('accept', () => partnerApi.accept(task.assignmentId), 'Accepted - head to the store')}>{busy === 'accept' && <Spinner className="h-4 w-4 text-white" />} Accept</button>
        </div>
      </div>
    </div>
  );
}

function PickupCard({ task, onChange }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const s = task.store;
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await partnerApi.pickup(task.assignmentId, code);
      toast.success('Picked up - ride safe!');
      onChange();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="card space-y-3 p-4">
      <p className="text-xs font-bold uppercase tracking-wide text-leaf-700">Step 1 of 2 · Pick up from store</p>
      <div>
        <p className="font-bold">{s?.name}</p>
        <p className="text-sm text-earth-600">{s?.address}</p>
      </div>
      <div className="flex gap-2">
        <a className="btn-primary flex-1" target="_blank" rel="noreferrer" href={directionsUrl(s?.latitude != null ? `${s.latitude},${s.longitude}` : s?.address)}><Navigation className="h-4 w-4" /> Navigate</a>
        {s?.phone && <a className="btn-outline flex-1" href={`tel:${s.phone}`}><Phone className="h-4 w-4" /> Call store</a>}
      </div>
      <p className="text-sm">Order <b className="font-mono">#{task.orderNumber.slice(-6)}</b> · {task.itemCount} items · for {task.customerName}</p>
      {task.orderStatus !== 'PACKED' ? <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">The store is still packing this order.</p> : (
        <form onSubmit={submit} className="space-y-2">
          <Field label="Pickup code on the packing slip">
            <input className="input text-center font-mono text-2xl tracking-[0.5em]" inputMode="numeric" maxLength={4} required value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
          </Field>
          <button className="btn-primary w-full" disabled={busy || code.length !== 4}>{busy && <Spinner className="h-4 w-4 text-white" />} Confirm pickup</button>
        </form>
      )}
    </div>
  );
}

function DeliverCard({ task, onChange }) {
  const [otp, setOtp] = useState('');
  const [receivedBy, setReceivedBy] = useState('Customer');
  const [note, setNote] = useState('');
  const [cashOk, setCashOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const cod = task.paymentMethod === 'COD';
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const pos = await currentPosition();
      await partnerApi.deliver(task.assignmentId, { otp, receivedBy, note: note || null, cashCollected: cod ? task.collectAmount : 0, ...(pos || {}) });
      toast.success(`Delivered! ${money(task.estimatedEarning)} added to your earnings`);
      onChange();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="card space-y-3 p-4">
      <p className="text-xs font-bold uppercase tracking-wide text-leaf-700">Step 2 of 2 · Deliver to customer</p>
      <div>
        <p className="font-bold">{task.customerName}</p>
        <p className="text-sm text-earth-600">{task.deliveryAddress}</p>
        {task.landmark && <p className="text-sm text-earth-600">Landmark: {task.landmark}</p>}
        {task.notes && <p className="mt-1 rounded-lg bg-earth-50 p-2 text-sm"><b>Note:</b> {task.notes}</p>}
      </div>
      <div className="flex gap-2">
        <a className="btn-primary flex-1" target="_blank" rel="noreferrer" href={directionsUrl(task.deliveryAddress)}><Navigation className="h-4 w-4" /> Navigate</a>
        {task.customerPhone && <a className="btn-outline flex-1" href={`tel:${task.customerPhone}`}><Phone className="h-4 w-4" /> Call</a>}
      </div>
      <form onSubmit={submit} className="space-y-3 border-t border-earth-100 pt-3">
        <Field label="Delivery OTP from the customer">
          <input className="input text-center font-mono text-2xl tracking-[0.5em]" inputMode="numeric" maxLength={4} required value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} />
        </Field>
        <Field label="Handed to">
          <select className="input" value={receivedBy} onChange={(e) => setReceivedBy(e.target.value)}>
            {['Customer', 'Family member', 'Security / reception', 'Neighbour'].map((r) => <option key={r}>{r}</option>)}
          </select>
        </Field>
        {cod && (
          <label className="flex items-start gap-3 rounded-xl bg-amber-50 p-3 text-sm">
            <input type="checkbox" className="mt-1" checked={cashOk} onChange={(e) => setCashOk(e.target.checked)} />
            <span><Banknote className="mr-1 inline h-4 w-4" aria-hidden="true" />I collected <b>{money(task.collectAmount)}</b> in cash</span>
          </label>
        )}
        <input className="input" maxLength={255} placeholder="Note (optional)" aria-label="Delivery note" value={note} onChange={(e) => setNote(e.target.value)} />
        <button className="btn-primary w-full py-3" disabled={busy || otp.length !== 4 || (cod && !cashOk)}>{busy ? <Spinner className="h-4 w-4 text-white" /> : <CheckCircle2 className="h-5 w-5" />} Complete delivery</button>
      </form>
    </div>
  );
}

export default function PartnerHome() {
  const { profile, refresh } = usePartner();
  const [tasks, setTasks] = useState(null);
  const seenOffers = useRef(new Set());
  const load = useCallback(() => partnerApi.tasks().then((list) => {
    const offers = list.filter((t) => t.status === 'OFFERED').map((t) => t.assignmentId);
    if (offers.some((id) => !seenOffers.current.has(id))) {
      chime();
      if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    }
    seenOffers.current = new Set(offers);
    setTasks(list);
  }).catch(() => {}), []);
  usePolling(load, 10000, profile.canWork);
  const changed = () => { load(); refresh(); };

  return (
    <div className="space-y-4">
      <KycBanner profile={profile} />
      {profile.canWork && <OnlineSwitch />}
      {tasks?.map((t) => (
        <div key={t.assignmentId}>
          {t.status === 'OFFERED' && <OfferCard task={t} onChange={changed} />}
          {t.status === 'ACCEPTED' && <PickupCard task={t} onChange={changed} />}
          {t.status === 'PICKED_UP' && <DeliverCard task={t} onChange={changed} />}
        </div>
      ))}
      {profile.online && tasks && !tasks.length && (
        <div className="py-10 text-center text-earth-500">
          <p className="text-4xl">🛵</p>
          <p className="mt-2 font-semibold">Waiting for the next order</p>
          <p className="text-sm">Stay near {profile.store?.name || 'your store'}. We check for new orders every few seconds.</p>
        </div>
      )}
      {profile.cashInHand > 0 && (
        <p className="rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">You are holding <b>{money(profile.cashInHand)}</b> in collected cash. Hand it to the store manager at the end of your shift.</p>
      )}
      <p className="text-center text-xs text-earth-400">Ride safely. There are no delivery timers and no penalties for declining - your pay never depends on speed. Delivery dates are shown as booked by the customer{tasks?.[0] ? ` (next: ${formatDate(tasks[0].deliveryDate)} · ${tasks[0].slotLabel})` : ''}.</p>
    </div>
  );
}
