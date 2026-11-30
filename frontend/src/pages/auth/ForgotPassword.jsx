import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MailCheck } from 'lucide-react';
import AuthShell from './AuthShell';
import { Field, Spinner } from '../../components/ui';
import { authApi } from '../../api/services';
import { errorMessage } from '../../api/client';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState('');
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setError('Enter a valid email');
      return;
    }
    setBusy(true);
    try {
      const res = await authApi.forgotPassword(email.trim());
      setSent(res.message);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Forgot password"
      subtitle="Enter your registered email and we'll send you a reset link."
      footer={<Link to="/login" className="font-semibold text-leaf-700 hover:underline">Back to login</Link>}
    >
      {sent ? (
        <div className="flex gap-3 rounded-2xl bg-leaf-50 p-4 text-sm text-leaf-800">
          <MailCheck className="h-5 w-5 shrink-0" />
          <p>{sent} The link is valid for 30 minutes.</p>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <Field label="Email" error={error}>
            <input type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          </Field>
          <button className="btn-primary w-full" disabled={busy}>
            {busy && <Spinner className="h-4 w-4 text-white" />} Send reset link
          </button>
        </form>
      )}
    </AuthShell>
  );
}
