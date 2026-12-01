import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { errorMessage, fieldErrors } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Field, Spinner } from '../components/ui';
import { PASSWORD, PHONE } from '../utils/format';
import { VEHICLES } from './PartnerProfile';

const EMPTY = {
  fullName: '', email: '', phone: '', password: '', vehicleType: 'MOTORCYCLE', vehicleNumber: '', licenceNumber: '',
  bankAccountName: '', bankAccountNumber: '', bankIfsc: '',
};

export default function PartnerRegister() {
  const { isPartner, partnerRegister } = useAuth();
  const navigate = useNavigate();
  const [f, setF] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  if (isPartner) return <Navigate to="/partner" replace />;

  const submit = async (e) => {
    e.preventDefault();
    const v = {};
    if (!f.fullName.trim()) v.fullName = 'Required';
    if (!PHONE.test(f.phone)) v.phone = 'Enter a valid 10 digit mobile number';
    if (!PASSWORD.test(f.password)) v.password = '8+ characters with a letter and a number';
    if (f.vehicleType !== 'BICYCLE' && !f.vehicleNumber.trim()) v.vehicleNumber = 'Required for motor vehicles';
    if (f.vehicleType !== 'BICYCLE' && !f.licenceNumber.trim()) v.licenceNumber = 'Required for motor vehicles';
    setErrors(v);
    if (Object.keys(v).length) return;
    setBusy(true);
    try {
      await partnerRegister({ ...f, email: f.email.trim(), bankIfsc: f.bankIfsc.toUpperCase() });
      toast.success('Application submitted! We will verify your details shortly.');
      navigate('/partner', { replace: true });
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-leaf-800 to-leaf-600 p-4">
      <form onSubmit={submit} className="mx-auto max-w-lg space-y-4 rounded-3xl bg-white p-6 shadow-2xl">
        <div className="text-center">
          <img src="/logo.png" alt="Namma Thottam" className="mx-auto h-20 w-20 object-contain" />
          <h1 className="text-xl font-extrabold">Deliver with Namma Thottam</h1>
          <p className="text-sm text-earth-500">Flexible hours · weekly payouts · no speed targets</p>
        </div>
        <fieldset className="space-y-3">
          <legend className="font-bold">About you</legend>
          <Field label="Full name (as on licence)" error={errors.fullName}><input className="input" value={f.fullName} onChange={set('fullName')} /></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Mobile number" error={errors.phone}><input className="input" inputMode="numeric" maxLength={10} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, '') })} /></Field>
            <Field label="Email" error={errors.email}><input className="input" type="email" required autoComplete="username" value={f.email} onChange={set('email')} /></Field>
          </div>
          <Field label="Password" error={errors.password}><input className="input" type="password" autoComplete="new-password" value={f.password} onChange={set('password')} /></Field>
        </fieldset>
        <fieldset className="space-y-3">
          <legend className="font-bold">Vehicle & licence</legend>
          <Field label="Vehicle"><select className="input" value={f.vehicleType} onChange={set('vehicleType')}>{VEHICLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Vehicle number" error={errors.vehicleNumber}><input className="input uppercase" maxLength={20} placeholder="TN 09 AB 1234" value={f.vehicleNumber} onChange={set('vehicleNumber')} /></Field>
            <Field label="Driving licence number" error={errors.licenceNumber}><input className="input uppercase" maxLength={30} value={f.licenceNumber} onChange={set('licenceNumber')} /></Field>
          </div>
        </fieldset>
        <fieldset className="space-y-3">
          <legend className="font-bold">Bank account for payouts <span className="font-normal text-earth-400">(you can add this later)</span></legend>
          <Field label="Account holder name"><input className="input" value={f.bankAccountName} onChange={set('bankAccountName')} /></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Account number" error={errors.bankAccountNumber}><input className="input" inputMode="numeric" maxLength={18} value={f.bankAccountNumber} onChange={(e) => setF({ ...f, bankAccountNumber: e.target.value.replace(/\D/g, '') })} /></Field>
            <Field label="IFSC" error={errors.bankIfsc}><input className="input uppercase" maxLength={11} value={f.bankIfsc} onChange={set('bankIfsc')} /></Field>
          </div>
        </fieldset>
        <p className="rounded-xl bg-earth-50 p-3 text-xs text-earth-600">Our team verifies your licence, vehicle and bank details with you before your first shift. While you are online, your location is shared with your store and with the customer whose order you are carrying.</p>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={agree} onChange={(e) => setAgree(e.target.checked)} /> I confirm these details are correct and agree to share my location while online.</label>
        <button className="btn-primary w-full py-3" disabled={busy || !agree}>{busy && <Spinner className="h-4 w-4 text-white" />} Submit application</button>
        <p className="text-center text-sm text-earth-500">Already registered? <Link to="/partner/login" className="font-semibold text-leaf-700">Login</Link></p>
      </form>
    </div>
  );
}
