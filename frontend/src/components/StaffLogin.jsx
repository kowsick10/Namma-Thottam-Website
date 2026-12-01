import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { errorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Field, Spinner } from './ui';

/** Email + password login for staff apps (store dashboard, delivery partner app). */
export default function StaffLogin({ role, home, title, subtitle, icon: Icon, wrongRoleMessage, footer, gradient }) {
  const { user, roleLogin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (user?.roles?.includes(role)) return <Navigate to={home} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const u = await roleLogin(form.email.trim(), form.password, role, wrongRoleMessage);
      toast.success(`Vanakkam, ${u.fullName.split(' ')[0]}`);
      navigate(location.state?.from || home, { replace: true });
    } catch (err) {
      setError(errorMessage(err, 'Login failed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`flex min-h-screen items-center justify-center p-4 ${gradient}`}>
      <div className="w-full max-w-sm rounded-3xl bg-white p-8 shadow-2xl">
        <img src="/logo.png" alt="Namma Thottam" className="mx-auto h-24 w-24 object-contain" />
        <h1 className="mt-2 flex items-center justify-center gap-2 text-center text-xl font-extrabold">
          {Icon && <Icon className="h-5 w-5 text-leaf-600" aria-hidden="true" />} {title}
        </h1>
        <p className="text-center text-sm text-earth-500">{subtitle}</p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <Field label="Email">
            <input type="email" className="input" autoComplete="username" value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          </Field>
          <Field label="Password">
            <input type="password" className="input" autoComplete="current-password" value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })} required />
          </Field>
          {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <button className="btn-primary w-full" disabled={busy}>{busy && <Spinner className="h-4 w-4 text-white" />} Login</button>
        </form>
        {footer && <div className="mt-5 text-center text-sm text-earth-500">{footer}</div>}
      </div>
    </div>
  );
}
