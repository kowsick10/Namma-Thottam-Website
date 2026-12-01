import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LifeBuoy, LogOut, Phone, Star } from 'lucide-react';
import { partnerApi } from '../api/services';
import { errorMessage, fieldErrors } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Field, Spinner } from '../components/ui';
import { usePartner } from './PartnerLayout';

export const VEHICLES = [['BICYCLE', 'Bicycle'], ['ELECTRIC_SCOOTER', 'Electric scooter'], ['MOTORCYCLE', 'Motorcycle']];
const KYC = { PENDING: ['Under review', 'bg-amber-100 text-amber-800'], APPROVED: ['Verified', 'bg-leaf-100 text-leaf-800'], REJECTED: ['Needs changes', 'bg-red-100 text-red-700'] };

export default function PartnerProfile() {
  const { profile, setProfile } = usePartner();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [f, setF] = useState({
    vehicleType: profile.vehicleType, vehicleNumber: profile.vehicleNumber || '', licenceNumber: profile.licenceNumber || '',
    bankAccountName: profile.bankAccountName || '', bankAccountNumber: '', bankIfsc: profile.bankIfsc || '',
  });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const [kycLabel, kycTone] = KYC[profile.kycStatus];
  const s = profile.stats;

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      // An empty account number means "keep the current account" (null); the app never receives the full number back.
      const updated = await partnerApi.update({ ...f, bankAccountNumber: f.bankAccountNumber || null });
      setProfile(updated);
      setErrors({});
      setF({ ...f, bankAccountNumber: '' });
      toast.success('Profile saved');
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="card p-4">
        <div className="flex items-center justify-between"><p className="font-bold">{profile.fullName}</p><span className={`chip ${kycTone}`}>{kycLabel}</span></div>
        <p className="text-sm text-earth-500">{profile.email} · {profile.phone}</p>
        {profile.kycNote && <p className="mt-2 text-sm text-earth-700"><b>Note from our team:</b> {profile.kycNote}</p>}
      </div>

      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="card p-3"><p className="text-xl font-extrabold">{s.deliveredTotal}</p><p className="text-xs text-earth-500">Deliveries</p></div>
        <div className="card p-3"><p className="flex items-center justify-center gap-1 text-xl font-extrabold">{s.averageRating ?? '—'}{s.averageRating && <Star className="h-4 w-4 fill-sun-400 text-sun-500" aria-hidden="true" />}</p><p className="text-xs text-earth-500">{s.ratingCount} ratings</p></div>
        <div className="card p-3"><p className="text-xl font-extrabold">{s.acceptanceRate == null ? '—' : `${s.acceptanceRate}%`}</p><p className="text-xs text-earth-500">Accepted</p></div>
      </div>
      <p className="-mt-2 text-center text-xs text-earth-400">Missed offers are not counted against you.</p>

      <form onSubmit={save} className="card space-y-3 p-4">
        <p className="font-bold">Vehicle & documents</p>
        <Field label="Vehicle"><select className="input" value={f.vehicleType} onChange={set('vehicleType')}>{VEHICLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Vehicle number" error={errors.vehicleNumber}><input className="input uppercase" maxLength={20} value={f.vehicleNumber} onChange={set('vehicleNumber')} /></Field>
          <Field label="Driving licence no." error={errors.licenceNumber}><input className="input uppercase" maxLength={30} value={f.licenceNumber} onChange={set('licenceNumber')} /></Field>
        </div>
        <p className="pt-2 font-bold">Bank account for payouts {profile.bankVerified ? <span className="chip bg-leaf-100 text-leaf-800">Verified</span> : profile.bankAccountMasked && <span className="chip bg-amber-100 text-amber-800">Verification pending</span>}</p>
        <Field label="Account holder name"><input className="input" maxLength={120} value={f.bankAccountName} onChange={set('bankAccountName')} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Account number" error={errors.bankAccountNumber} hint={profile.bankAccountMasked ? `Current: ${profile.bankAccountMasked}. Leave empty to keep.` : undefined}>
            <input className="input" inputMode="numeric" maxLength={18} value={f.bankAccountNumber} onChange={(e) => setF({ ...f, bankAccountNumber: e.target.value.replace(/\D/g, '') })} />
          </Field>
          <Field label="IFSC" error={errors.bankIfsc}><input className="input uppercase" maxLength={11} value={f.bankIfsc} onChange={(e) => setF({ ...f, bankIfsc: e.target.value.toUpperCase() })} /></Field>
        </div>
        <p className="text-xs text-earth-400">Changing bank details sends them for verification again before your next withdrawal.</p>
        <button className="btn-primary w-full" disabled={busy}>{busy && <Spinner className="h-4 w-4 text-white" />} Save</button>
      </form>

      <div className="card space-y-2 p-4 text-sm">
        <p className="flex items-center gap-2 font-bold"><LifeBuoy className="h-4 w-4" aria-hidden="true" /> Help & support</p>
        {profile.store && <p>{profile.store.name}{profile.store.phone && <> · <a className="font-semibold text-leaf-700" href={`tel:${profile.store.phone}`}><Phone className="inline h-3.5 w-3.5" /> {profile.store.phone}</a></>}</p>}
        <p>Email <a className="font-semibold text-leaf-700" href={`mailto:${profile.supportEmail}`}>{profile.supportEmail}</a></p>
        <p className="text-earth-500">In an emergency use the red SOS button or call 112.</p>
      </div>

      <button className="btn-ghost w-full border border-earth-200" onClick={() => { logout(); navigate('/partner/login'); }}><LogOut className="h-4 w-4" /> Logout</button>
    </div>
  );
}
