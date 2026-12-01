import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import toast from 'react-hot-toast';
import { History, Home, ShieldAlert, User, Wallet } from 'lucide-react';
import { partnerApi } from '../api/services';
import { errorMessage } from '../api/client';
import { Modal, PageLoader, Spinner } from '../components/ui';

const PartnerContext = createContext(null);
export const usePartner = () => useContext(PartnerContext);

/** Current position as { latitude, longitude } or null (never throws, gives up after 8 s). */
export function currentPosition() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ latitude: Number(p.coords.latitude.toFixed(6)), longitude: Number(p.coords.longitude.toFixed(6)) }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 },
    );
    return undefined;
  });
}

/**
 * Shares the partner's GPS position every ~15 s while they are online, so the store can match them to
 * nearby orders and the customer can follow their delivery. Nothing is sent while offline.
 */
function useLocationSharing(online) {
  const [gps, setGps] = useState('off');
  const lastSent = useRef(0);
  useEffect(() => {
    if (!online) { setGps('off'); return undefined; }
    if (!navigator.geolocation) { setGps('unsupported'); return undefined; }
    setGps('waiting');
    const id = navigator.geolocation.watchPosition(
      (p) => {
        setGps('on');
        if (Date.now() - lastSent.current < 15000) return;
        lastSent.current = Date.now();
        partnerApi.location(Number(p.coords.latitude.toFixed(6)), Number(p.coords.longitude.toFixed(6))).catch(() => {});
      },
      (err) => setGps(err.code === 1 ? 'denied' : 'error'),
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [online]);
  return gps;
}

function SosButton() {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    try {
      const pos = await currentPosition();
      const r = await partnerApi.sos({ ...(pos || {}), message: message.trim() || null });
      toast.success(r.message, { duration: 8000 });
      setOpen(false);
      setMessage('');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <button onClick={() => setOpen(true)} className="fixed bottom-20 right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-red-600 text-white shadow-xl ring-4 ring-red-200" aria-label="Emergency SOS">
        <ShieldAlert className="h-7 w-7" />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Emergency help" size="max-w-md">
        <div className="space-y-3">
          <a href="tel:112" className="btn-danger w-full py-4 text-lg">Call 112 (police, ambulance, fire)</a>
          <p className="text-center text-sm text-earth-500">or alert your store and the Namma Thottam team with your location</p>
          <label className="sr-only" htmlFor="sos-msg">What happened?</label>
          <textarea id="sos-msg" className="input" rows={2} maxLength={250} placeholder="What happened? (optional) e.g. accident, vehicle breakdown, unsafe area" value={message} onChange={(e) => setMessage(e.target.value)} />
          <button className="btn-earth w-full" onClick={send} disabled={busy}>{busy && <Spinner className="h-4 w-4 text-white" />} Send SOS alert</button>
        </div>
      </Modal>
    </>
  );
}

const NAV = [['/partner', 'Home', Home, true], ['/partner/earnings', 'Earnings', Wallet], ['/partner/history', 'History', History], ['/partner/profile', 'Profile', User]];

export default function PartnerLayout() {
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState('');
  const refresh = useCallback(() => partnerApi.me().then((p) => { setProfile(p); setError(''); return p; })
    .catch((e) => setError(errorMessage(e))), []);
  useEffect(() => { refresh(); }, [refresh]);
  const gps = useLocationSharing(!!profile?.online);

  if (!profile) return error ? <p className="p-6 text-center text-sm text-red-700">{error}</p> : <PageLoader label="Starting your shift..." />;

  return (
    <PartnerContext.Provider value={{ profile, setProfile, refresh, gps }}>
      <div className="mx-auto min-h-screen max-w-lg bg-cream pb-44">
        <header className="sticky top-0 z-20 flex items-center gap-3 bg-leaf-800 px-4 py-3 text-white">
          <img src="/logo.png" alt="" className="h-9 w-9 rounded-full bg-white object-contain" />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate font-bold">{profile.fullName}</p>
            <p className="text-xs text-leaf-100">{profile.store?.name || 'Namma Thottam Partner'}</p>
          </div>
          <span className={`chip ${profile.online ? 'bg-leaf-400 text-white' : 'bg-white/20 text-white'}`}>{profile.online ? 'Online' : 'Offline'}</span>
        </header>
        <main className="p-4"><Outlet /></main>
        <SosButton />
        <nav className="fixed inset-x-0 bottom-0 z-20 mx-auto flex max-w-lg border-t border-earth-100 bg-white" aria-label="Partner">
          {NAV.map(([to, label, Icon, end]) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `flex flex-1 flex-col items-center gap-0.5 py-2.5 text-xs font-semibold ${isActive ? 'text-leaf-700' : 'text-earth-400'}`}>
              <Icon className="h-5 w-5" aria-hidden="true" /> {label}
            </NavLink>
          ))}
        </nav>
      </div>
    </PartnerContext.Provider>
  );
}
