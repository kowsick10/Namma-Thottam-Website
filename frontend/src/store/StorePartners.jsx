import { useCallback, useState } from 'react';
import toast from 'react-hot-toast';
import { MapPin, Phone, ShieldAlert, Star } from 'lucide-react';
import { storeApi } from '../api/services';
import { errorMessage } from '../api/client';
import { AdminPageHeader } from '../admin/AdminLayout';
import { ConfirmDialog, EmptyState, PageLoader } from '../components/ui';
import { usePolling } from '../hooks/usePolling';
import { formatDateTime, money } from '../utils/format';

const VEHICLE = { BICYCLE: 'Bicycle', ELECTRIC_SCOOTER: 'E-scooter', MOTORCYCLE: 'Motorcycle' };

export function SosList({ alerts, onResolve }) {
  if (!alerts.length) return <p className="text-sm text-earth-400">No SOS alerts.</p>;
  return (
    <ul className="space-y-2">
      {alerts.map((s) => (
        <li key={s.id} className={`flex flex-wrap items-center gap-3 rounded-2xl p-3 text-sm ${s.resolved ? 'bg-earth-50 text-earth-500' : 'bg-red-50 text-red-900'}`}>
          <ShieldAlert className={`h-5 w-5 ${s.resolved ? '' : 'text-red-600'}`} aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{s.partnerName} · {formatDateTime(s.createdAt)}{s.orderNumber && ` · order ${s.orderNumber}`}</p>
            <p>{s.message || 'No message'}{s.resolved && ` · resolved ${formatDateTime(s.resolvedAt)}`}</p>
          </div>
          {s.partnerPhone && <a className="btn-ghost px-3 py-1.5" href={`tel:${s.partnerPhone}`}><Phone className="h-4 w-4" /> Call</a>}
          {s.latitude != null && <a className="btn-ghost px-3 py-1.5" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${s.latitude},${s.longitude}`}><MapPin className="h-4 w-4" /> Map</a>}
          {!s.resolved && <button className="btn-danger px-3 py-1.5" onClick={() => onResolve(s.id)}>Mark resolved</button>}
        </li>
      ))}
    </ul>
  );
}

export default function StorePartners() {
  const [partners, setPartners] = useState(null);
  const [staff, setStaff] = useState([]);
  const [sos, setSos] = useState([]);
  const [settling, setSettling] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    storeApi.partners().then(setPartners).catch((e) => toast.error(errorMessage(e)));
    storeApi.staff().then(setStaff).catch(() => {});
    storeApi.sos().then(setSos).catch(() => {});
  }, []);
  usePolling(load, 20000);

  const resolve = async (id) => {
    try { await storeApi.resolveSos(id); toast.success('Alert resolved'); load(); } catch (e) { toast.error(errorMessage(e)); }
  };
  const settle = async () => {
    setBusy(true);
    try {
      const r = await storeApi.settleCash(settling.id);
      toast.success(`Received ${money(r.amount)} from ${r.partnerName} (${r.deliveries} orders)`);
      setSettling(null);
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (!partners) return <PageLoader />;

  return (
    <div className="space-y-5">
      <AdminPageHeader title="Partners & staff" subtitle="Who is online, cash to collect, and safety alerts" />

      <div className="card p-4">
        <h2 className="mb-3 font-bold">Safety alerts (SOS)</h2>
        <SosList alerts={sos} onResolve={resolve} />
      </div>

      <div className="card p-4">
        <h2 className="mb-3 font-bold">Delivery partners</h2>
        {!partners.length ? <EmptyState icon="🛵" title="No partners for this store yet" message="Partners sign up in the partner app; the admin approves their documents and assigns them to this store." /> : (
          <div className="overflow-x-auto">
            <table className="table-nt">
              <thead><tr><th>Partner</th><th>Status</th><th>Vehicle</th><th>Today</th><th>Rating</th><th>Cash in hand</th><th></th></tr></thead>
              <tbody>
                {partners.map((p) => (
                  <tr key={p.id}>
                    <td><p className="font-semibold">{p.name}</p>{p.phone && <a href={`tel:${p.phone}`} className="text-xs text-leaf-700">{p.phone}</a>}</td>
                    <td>
                      {!p.enabled ? <span className="chip bg-red-100 text-red-700">Disabled</span>
                        : p.kycStatus !== 'APPROVED' ? <span className="chip bg-amber-100 text-amber-800">KYC {p.kycStatus.toLowerCase()}</span>
                          : p.online ? <span className="chip bg-leaf-100 text-leaf-800">{p.activeDeliveries ? 'On delivery' : 'Online · free'}</span>
                            : <span className="chip bg-earth-100 text-earth-500">Offline</span>}
                      {p.lastLocationAt && <span className="block text-xs text-earth-400">GPS {formatDateTime(p.lastLocationAt)}</span>}
                    </td>
                    <td className="text-sm">{VEHICLE[p.vehicleType]}<span className="block font-mono text-xs text-earth-400">{p.vehicleNumber}</span></td>
                    <td>{p.deliveredToday} delivered</td>
                    <td>{p.averageRating ? <span className="inline-flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-sun-400 text-sun-500" aria-hidden="true" />{p.averageRating}</span> : '—'}</td>
                    <td className={Number(p.cashInHand) > 0 ? 'font-bold text-amber-700' : ''}>{money(p.cashInHand)}</td>
                    <td className="text-right">{Number(p.cashInHand) > 0 && <button className="btn-outline px-3 py-1.5" onClick={() => setSettling(p)}>Collect cash</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card p-4">
        <h2 className="mb-3 font-bold">Store staff</h2>
        <div className="overflow-x-auto">
          <table className="table-nt">
            <thead><tr><th>Name</th><th>Role</th><th>Email</th><th>Phone</th><th>Account</th></tr></thead>
            <tbody>
              {staff.map((s) => (
                <tr key={`${s.role}-${s.id}`}>
                  <td className="font-semibold">{s.name}</td><td>{s.role}</td><td className="text-sm">{s.email}</td><td>{s.phone || '—'}</td>
                  <td>{s.enabled ? <span className="chip bg-leaf-100 text-leaf-800">Active</span> : <span className="chip bg-red-100 text-red-700">Disabled</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-earth-400">New store manager accounts and partner approvals are handled by the admin.</p>
      </div>

      <ConfirmDialog open={!!settling} onClose={() => setSettling(null)} busy={busy} onConfirm={settle} confirmLabel="Confirm cash received"
        title="Collect cash-on-delivery money"
        message={settling && `Confirm you have received ${money(settling.cashInHand)} in cash from ${settling.name}. Count it before confirming.`} />
    </div>
  );
}
