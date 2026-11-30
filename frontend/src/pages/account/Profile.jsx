import { useState } from 'react';
import toast from 'react-hot-toast';
import { Field, Spinner } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { userApi } from '../../api/services';
import { errorMessage } from '../../api/client';
import { formatDate, PASSWORD, PHONE } from '../../utils/format';

export default function Profile() {
  const { user, setUser } = useAuth();
  const [form, setForm] = useState({ fullName: user.fullName, phone: user.phone || '' });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [busy, setBusy] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);
  const [errors, setErrors] = useState({});

  const saveProfile = async (e) => {
    e.preventDefault();
    const v = {};
    if (!form.fullName.trim()) v.fullName = 'Name is required';
    if (!PHONE.test(form.phone)) v.phone = 'Enter a valid 10 digit mobile number';
    setErrors(v);
    if (Object.keys(v).length) return;
    setBusy(true);
    try {
      setUser(await userApi.updateProfile(form));
      toast.success('Profile updated');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    if (!PASSWORD.test(pw.newPassword)) return toast.error('New password needs 8+ characters with a letter and a number');
    if (pw.newPassword !== pw.confirm) return toast.error('Passwords do not match');
    setPwBusy(true);
    try {
      const res = await userApi.changePassword({ currentPassword: pw.currentPassword, newPassword: pw.newPassword });
      toast.success(res.message);
      setPw({ currentPassword: '', newPassword: '', confirm: '' });
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setPwBusy(false);
    }
    return undefined;
  };

  return (
    <div className="space-y-5">
      <div className="card p-5">
        <h1 className="text-xl font-extrabold">My profile</h1>
        <p className="text-sm text-earth-500">Member since {formatDate(user.createdAt)}</p>
        <form onSubmit={saveProfile} className="mt-5 grid gap-4 sm:grid-cols-2" noValidate>
          <Field label="Full name" error={errors.fullName}>
            <input className="input" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
          </Field>
          <Field label="Mobile number" error={errors.phone}>
            <input className="input" maxLength={10} inputMode="numeric" value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, '') })} />
          </Field>
          <Field label="Email" hint="Email cannot be changed">
            <input className="input" value={user.email} disabled />
          </Field>
          <div className="flex items-end">
            <button className="btn-primary" disabled={busy}>{busy && <Spinner className="h-4 w-4 text-white" />} Save changes</button>
          </div>
        </form>
      </div>

      <div className="card p-5">
        <h2 className="text-lg font-bold">Change password</h2>
        <form onSubmit={changePassword} className="mt-4 grid gap-4 sm:grid-cols-3" noValidate>
          <Field label="Current password">
            <input type="password" className="input" value={pw.currentPassword} autoComplete="current-password"
              onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
          </Field>
          <Field label="New password">
            <input type="password" className="input" value={pw.newPassword} autoComplete="new-password"
              onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} />
          </Field>
          <Field label="Confirm new password">
            <input type="password" className="input" value={pw.confirm} autoComplete="new-password"
              onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
          </Field>
          <div className="sm:col-span-3">
            <button className="btn-earth" disabled={pwBusy || !pw.currentPassword}>{pwBusy && <Spinner className="h-4 w-4 text-white" />} Update password</button>
          </div>
        </form>
      </div>
    </div>
  );
}
