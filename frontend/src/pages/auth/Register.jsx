import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import AuthShell from './AuthShell';
import { Field, Spinner } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { errorMessage, fieldErrors } from '../../api/client';
import { PASSWORD, PHONE } from '../../utils/format';

function validate(f) {
  const e = {};
  if (!f.fullName.trim()) e.fullName = 'Full name is required';
  if (!/^\S+@\S+\.\S+$/.test(f.email)) e.email = 'Enter a valid email';
  if (!PHONE.test(f.phone)) e.phone = 'Enter a valid 10 digit Indian mobile number';
  if (!PASSWORD.test(f.password)) e.password = 'Use 8+ characters with at least one letter and one number';
  if (f.password !== f.confirm) e.confirm = 'Passwords do not match';
  return e;
}

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const set = (k) => (e) => setForm({ ...form, [k]: k === 'phone' ? e.target.value.replace(/\D/g, '') : e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const v = validate(form);
    setErrors(v);
    if (Object.keys(v).length) return;
    setBusy(true);
    try {
      const user = await register({
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone,
        password: form.password,
      });
      toast.success(`Welcome to Namma Thottam, ${user.fullName.split(' ')[0]}!`);
      navigate(location.state?.from || '/', { replace: true });
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err, 'Registration failed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="Join thousands of families choosing natural, traditional food."
      footer={<>Already have an account? <Link to="/login" state={location.state} className="font-semibold text-leaf-700 hover:underline">Login</Link></>}
    >
      <form onSubmit={submit} className="space-y-3.5" noValidate>
        <Field label="Full name" error={errors.fullName}>
          <input className="input" value={form.fullName} onChange={set('fullName')} autoComplete="name" placeholder="e.g. Meena Kumar" />
        </Field>
        <div className="grid gap-3.5 sm:grid-cols-2">
          <Field label="Email" error={errors.email}>
            <input type="email" className="input" value={form.email} onChange={set('email')} autoComplete="email" />
          </Field>
          <Field label="Mobile number" error={errors.phone}>
            <input className="input" value={form.phone} onChange={set('phone')} maxLength={10} inputMode="numeric" autoComplete="tel" placeholder="10 digit mobile" />
          </Field>
        </div>
        <Field label="Password" error={errors.password} hint="At least 8 characters with a letter and a number">
          <input type="password" className="input" value={form.password} onChange={set('password')} autoComplete="new-password" />
        </Field>
        <Field label="Confirm password" error={errors.confirm}>
          <input type="password" className="input" value={form.confirm} onChange={set('confirm')} autoComplete="new-password" />
        </Field>
        {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <button className="btn-primary w-full" disabled={busy}>
          {busy && <Spinner className="h-4 w-4 text-white" />} Create account
        </button>
        <p className="text-center text-xs text-earth-400">
          By signing up you agree to our <Link to="/terms" className="underline">Terms</Link> and <Link to="/privacy" className="underline">Privacy policy</Link>.
        </p>
      </form>
    </AuthShell>
  );
}
