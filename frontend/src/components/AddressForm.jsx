import { useState } from 'react';
import { Field, Spinner } from './ui';
import { PHONE, TN_PINCODE } from '../utils/format';
import { fieldErrors, errorMessage } from '../api/client';

const EMPTY = {
  label: 'Home', fullName: '', phone: '', line1: '', line2: '', landmark: '', city: '', district: '', pincode: '', defaultAddress: false,
};

const TN_DISTRICTS = [
  'Ariyalur', 'Chengalpattu', 'Chennai', 'Coimbatore', 'Cuddalore', 'Dharmapuri', 'Dindigul', 'Erode', 'Kallakurichi',
  'Kancheepuram', 'Kanyakumari', 'Karur', 'Krishnagiri', 'Madurai', 'Mayiladuthurai', 'Nagapattinam', 'Namakkal',
  'Nilgiris', 'Perambalur', 'Pudukkottai', 'Ramanathapuram', 'Ranipet', 'Salem', 'Sivaganga', 'Tenkasi', 'Thanjavur',
  'Theni', 'Thoothukudi', 'Tiruchirappalli', 'Tirunelveli', 'Tirupathur', 'Tiruppur', 'Tiruvallur', 'Tiruvannamalai',
  'Tiruvarur', 'Vellore', 'Viluppuram', 'Virudhunagar',
];

function validate(f) {
  const e = {};
  if (!f.fullName.trim()) e.fullName = 'Name is required';
  if (!PHONE.test(f.phone)) e.phone = 'Enter a valid 10 digit mobile number';
  if (!f.line1.trim()) e.line1 = 'House / street is required';
  if (!f.city.trim()) e.city = 'City is required';
  if (!f.district) e.district = 'Select a district';
  if (!TN_PINCODE.test(f.pincode)) e.pincode = 'Enter a valid Tamil Nadu PIN code';
  return e;
}

/** Add / edit delivery address. onSubmit must return a promise. */
export default function AddressForm({ initial, onSubmit, onCancel, submitLabel = 'Save address' }) {
  const [form, setForm] = useState({ ...EMPTY, ...initial });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k, numeric) => (e) =>
    setForm({ ...form, [k]: numeric ? e.target.value.replace(/\D/g, '') : e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    const v = validate(form);
    setErrors(v);
    setError('');
    if (Object.keys(v).length) return;
    setBusy(true);
    try {
      await onSubmit(form);
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3" noValidate>
      <div className="flex gap-2">
        {['Home', 'Work', 'Other'].map((l) => (
          <button type="button" key={l} onClick={() => setForm({ ...form, label: l })}
            className={`rounded-full border px-3 py-1 text-xs font-semibold ${form.label === l ? 'border-leaf-600 bg-leaf-50 text-leaf-700' : 'border-earth-200 text-earth-600'}`}>
            {l}
          </button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Receiver name" error={errors.fullName}><input className="input" value={form.fullName} onChange={set('fullName')} /></Field>
        <Field label="Mobile number" error={errors.phone}><input className="input" maxLength={10} inputMode="numeric" value={form.phone} onChange={set('phone', true)} /></Field>
      </div>
      <Field label="House no, building, street" error={errors.line1}><input className="input" value={form.line1} onChange={set('line1')} /></Field>
      <Field label="Area / locality (optional)" error={errors.line2}><input className="input" value={form.line2 || ''} onChange={set('line2')} /></Field>
      <Field label="Landmark (optional)"><input className="input" value={form.landmark || ''} onChange={set('landmark')} /></Field>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="City / town" error={errors.city}><input className="input" value={form.city} onChange={set('city')} /></Field>
        <Field label="District" error={errors.district}>
          <select className="input" value={form.district} onChange={set('district')}>
            <option value="">Select</option>
            {TN_DISTRICTS.map((d) => <option key={d}>{d}</option>)}
          </select>
        </Field>
        <Field label="PIN code" error={errors.pincode}><input className="input" maxLength={6} inputMode="numeric" value={form.pincode} onChange={set('pincode', true)} /></Field>
      </div>
      <p className="text-xs text-earth-400">State: Tamil Nadu</p>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="accent-leaf-600" checked={form.defaultAddress} onChange={(e) => setForm({ ...form, defaultAddress: e.target.checked })} />
        Make this my default address
      </label>
      {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <div className="flex justify-end gap-2 pt-1">
        {onCancel && <button type="button" className="btn-ghost" onClick={onCancel}>Cancel</button>}
        <button className="btn-primary" disabled={busy}>{busy && <Spinner className="h-4 w-4 text-white" />} {submitLabel}</button>
      </div>
    </form>
  );
}
