import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import AuthShell from './AuthShell';
import { Field, Spinner } from '../../components/ui';
import { authApi } from '../../api/services';
import { errorMessage } from '../../api/client';
import { PASSWORD } from '../../utils/format';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!PASSWORD.test(password)) return setError('Use 8+ characters with at least one letter and one number');
    if (password !== confirm) return setError('Passwords do not match');
    setBusy(true);
    try {
      const res = await authApi.resetPassword(token, password);
      toast.success(res.message);
      navigate('/login', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  if (!token) {
    return (
      <AuthShell title="Invalid link" subtitle="This password reset link is missing its token."
        footer={<Link to="/forgot-password" className="font-semibold text-leaf-700 hover:underline">Request a new link</Link>} />
    );
  }

  return (
    <AuthShell title="Choose a new password" footer={<Link to="/login" className="font-semibold text-leaf-700 hover:underline">Back to login</Link>}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="New password" hint="At least 8 characters with a letter and a number">
          <input type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
        </Field>
        <Field label="Confirm new password">
          <input type="password" className="input" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
        </Field>
        {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <button className="btn-primary w-full" disabled={busy}>
          {busy && <Spinner className="h-4 w-4 text-white" />} Reset password
        </button>
      </form>
    </AuthShell>
  );
}
