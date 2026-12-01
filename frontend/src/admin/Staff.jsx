import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Plus, Search } from 'lucide-react';
import { adminApi } from '../api/services';
import { errorMessage, fieldErrors } from '../api/client';
import { EmptyState, Field, Modal, PageLoader, Pagination, Spinner, Toggle } from '../components/ui';
import { formatDateTime, money } from '../utils/format';
import { SosList } from '../store/StorePartners';
import { AdminPageHeader } from './AdminLayout';

const KYC_TONE = { PENDING: 'bg-amber-100 text-amber-800', APPROVED: 'bg-leaf-100 text-leaf-800', REJECTED: 'bg-red-100 text-red-700' };
const VEHICLE = { BICYCLE: 'Bicycle', ELECTRIC_SCOOTER: 'E-scooter', MOTORCYCLE: 'Motorcycle' };

function KycReview({ partner, stores, onDone }) {
  const [storeId, setStoreId] = useState(partner.storeId || stores.find((s) => s.active)?.id || '');
  const [note, setNote] = useState(partner.kycNote || '');
  const [busy, setBusy] = useState('');
  const decide = async (status) => {
    setBusy(status);
    try {
      await adminApi.decideKyc(partner.id, { status, storeId: storeId ? Number(storeId) : null, note });
      toast.success(status === 'APPROVED' ? `${partner.fullName} approved` : 'Partner informed');
      onDone();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy('');
    }
  };
  const bank = async (verified) => {
    try { await adminApi.verifyBank(partner.id, verified); toast.success(verified ? 'Bank account verified' : 'Bank verification removed'); onDone(); } catch (e) { toast.error(errorMessage(e)); }
  };
  return (
    <div className="space-y-4 text-sm">
      <dl className="grid grid-cols-2 gap-3 rounded-2xl bg-earth-50 p-4">
        <div><dt className="label">Phone</dt><dd>{partner.phone}</dd></div>
        <div><dt className="label">Email</dt><dd className="break-all">{partner.email}</dd></div>
        <div><dt className="label">Vehicle</dt><dd>{VEHICLE[partner.vehicleType]} · <span className="font-mono">{partner.vehicleNumber || '—'}</span></dd></div>
        <div><dt className="label">Licence</dt><dd className="font-mono">{partner.licenceNumber || '—'}</dd></div>
        <div><dt className="label">Bank</dt><dd>{partner.bankAccountName || '—'}<br /><span className="font-mono">{partner.bankAccountMasked || '—'} · {partner.bankIfsc || '—'}</span></dd></div>
        <div><dt className="label">Applied</dt><dd>{formatDateTime(partner.createdAt)}</dd></div>
      </dl>
      <p className="text-xs text-earth-500">Check the original driving licence, RC and a cancelled cheque or bank statement with the partner in person or on a video call before approving. Documents are not uploaded to the app.</p>
      <Field label="Deliver for store">
        <select className="input" value={storeId} onChange={(e) => setStoreId(e.target.value)}>
          <option value="">Choose a store</option>
          {stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </Field>
      <Field label="Note to partner" hint="Required when rejecting"><input className="input" maxLength={255} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      <div className="flex flex-wrap gap-2">
        <button className="btn-primary" disabled={!!busy} onClick={() => decide('APPROVED')}>{busy === 'APPROVED' && <Spinner className="h-4 w-4 text-white" />} Approve</button>
        <button className="btn-danger" disabled={!!busy} onClick={() => decide('REJECTED')}>{busy === 'REJECTED' && <Spinner className="h-4 w-4 text-white" />} Reject</button>
      </div>
      <div className="flex items-center justify-between border-t border-earth-100 pt-3">
        <span>Bank account {partner.bankVerified ? <b className="text-leaf-700">verified</b> : 'not verified'}</span>
        <button className="btn-outline px-3 py-1.5" disabled={!partner.bankAccountMasked} onClick={() => bank(!partner.bankVerified)}>{partner.bankVerified ? 'Remove verification' : 'Mark bank verified'}</button>
      </div>
    </div>
  );
}

function PartnersTab({ stores, initialKyc }) {
  const [filters, setFilters] = useState({ kyc: initialKyc || '', q: '', page: 0 });
  const [search, setSearch] = useState('');
  const [result, setResult] = useState(null);
  const [review, setReview] = useState(null);
  const load = useCallback(() => adminApi.partners({ kyc: filters.kyc || undefined, q: filters.q || undefined, page: filters.page })
    .then(setResult).catch((e) => toast.error(errorMessage(e))), [filters]);
  useEffect(() => { load(); }, [load]);
  const toggle = async (p) => {
    try { await adminApi.setPartnerStatus(p.id, !p.enabled); toast.success(p.enabled ? 'Account disabled' : 'Account enabled'); load(); } catch (e) { toast.error(errorMessage(e)); }
  };
  return (
    <div className="card p-4">
      <div className="mb-3 flex flex-wrap gap-2">
        <form className="relative min-w-52 flex-1" onSubmit={(e) => { e.preventDefault(); setFilters({ ...filters, q: search, page: 0 }); }}>
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-earth-400" aria-hidden="true" />
          <input className="input pl-9" placeholder="Name, email or phone" aria-label="Search partners" value={search} onChange={(e) => setSearch(e.target.value)} />
        </form>
        <select className="input w-auto" aria-label="KYC status" value={filters.kyc} onChange={(e) => setFilters({ ...filters, kyc: e.target.value, page: 0 })}>
          <option value="">All</option><option value="PENDING">Pending review</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option>
        </select>
      </div>
      {!result ? <PageLoader /> : !result.content.length ? <EmptyState icon="🛵" title="No delivery partners" message="Partners apply at /partner/register." /> : (
        <div className="overflow-x-auto">
          <table className="table-nt">
            <thead><tr><th>Partner</th><th>KYC</th><th>Bank</th><th>Store</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {result.content.map((p) => (
                <tr key={p.id}>
                  <td><p className="font-semibold">{p.fullName}</p><p className="text-xs text-earth-400">{p.phone} · {VEHICLE[p.vehicleType]}</p></td>
                  <td><span className={`chip ${KYC_TONE[p.kycStatus]}`}>{p.kycStatus.toLowerCase()}</span></td>
                  <td>{p.bankVerified ? <span className="chip bg-leaf-100 text-leaf-800">Verified</span> : p.bankAccountMasked ? <span className="chip bg-amber-100 text-amber-800">To verify</span> : <span className="text-xs text-earth-400">Not added</span>}</td>
                  <td>{p.storeName || '—'}</td>
                  <td>{!p.enabled ? <span className="chip bg-red-100 text-red-700">Disabled</span> : p.online ? <span className="chip bg-leaf-100 text-leaf-800">Online</span> : <span className="chip bg-earth-100 text-earth-500">Offline</span>}</td>
                  <td className="whitespace-nowrap text-right">
                    <button className="btn-outline px-3 py-1.5" onClick={() => setReview(p)}>Review</button>
                    <button className="btn-ghost ml-1 px-3 py-1.5" onClick={() => toggle(p)}>{p.enabled ? 'Disable' : 'Enable'}</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {result && <Pagination page={result.page} totalPages={result.totalPages} onChange={(page) => setFilters({ ...filters, page })} />}
      <Modal open={!!review} onClose={() => setReview(null)} title={review ? `Review ${review.fullName}` : ''}>
        {review && <KycReview partner={review} stores={stores} onDone={() => { setReview(null); load(); }} />}
      </Modal>
    </div>
  );
}

function ManagersTab({ stores }) {
  const [list, setList] = useState(null);
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => adminApi.managers().then(setList).catch((e) => toast.error(errorMessage(e))), []);
  useEffect(() => { load(); }, [load]);
  const create = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await adminApi.createManager({ ...form, storeId: Number(form.storeId) });
      toast.success('Store manager account created. Share the login details privately.');
      setForm(null);
      load();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  const update = async (m, patch) => {
    try { await adminApi.updateManager(m.id, { storeId: m.storeId, enabled: m.enabled, ...patch }); toast.success('Saved'); load(); } catch (e) { toast.error(errorMessage(e)); }
  };
  if (!list) return <PageLoader />;
  return (
    <div className="card p-4">
      <div className="mb-3 flex justify-between"><p className="text-sm text-earth-500">Store managers log in at <b>/store/login</b>.</p>
        <button className="btn-primary" onClick={() => { setErrors({}); setForm({ fullName: '', email: '', phone: '', password: '', storeId: stores[0]?.id || '' }); }}><Plus className="h-4 w-4" /> Add manager</button></div>
      {!list.length ? <EmptyState icon="🧑‍💼" title="No store managers yet" /> : (
        <table className="table-nt">
          <thead><tr><th>Name</th><th>Email</th><th>Store</th><th>Account</th></tr></thead>
          <tbody>
            {list.map((m) => (
              <tr key={m.id}>
                <td className="font-semibold">{m.fullName}<span className="block text-xs font-normal text-earth-400">{m.phone}</span></td>
                <td className="text-sm">{m.email}</td>
                <td><select className="input w-auto py-1.5" aria-label={`Store for ${m.fullName}`} value={m.storeId || ''} onChange={(e) => update(m, { storeId: Number(e.target.value) })}>
                  {stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></td>
                <td><Toggle checked={m.enabled} onChange={(v) => update(m, { enabled: v })} label={m.enabled ? 'Active' : 'Disabled'} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <Modal open={!!form} onClose={() => setForm(null)} title="New store manager">
        {form && (
          <form onSubmit={create} className="space-y-3">
            <Field label="Full name" error={errors.fullName}><input className="input" required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Email" error={errors.email}><input className="input" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
              <Field label="Phone" error={errors.phone}><input className="input" inputMode="numeric" maxLength={10} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, '') })} /></Field>
            </div>
            <Field label="Temporary password" error={errors.password} hint="8+ characters with a letter and a number"><input className="input" type="text" autoComplete="new-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>
            <Field label="Store"><select className="input" value={form.storeId} onChange={(e) => setForm({ ...form, storeId: e.target.value })}>{stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
            <button className="btn-primary w-full" disabled={busy}>{busy && <Spinner className="h-4 w-4 text-white" />} Create account</button>
          </form>
        )}
      </Modal>
    </div>
  );
}

function PayoutsTab() {
  const [status, setStatus] = useState('REQUESTED');
  const [page, setPage] = useState(0);
  const [result, setResult] = useState(null);
  const [deciding, setDeciding] = useState(null);
  const [ref, setRef] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => adminApi.payouts({ status: status || undefined, page }).then(setResult).catch((e) => toast.error(errorMessage(e))), [status, page]);
  useEffect(() => { load(); }, [load]);
  const decide = async (decision) => {
    setBusy(true);
    try {
      await adminApi.decidePayout(deciding.id, decision === 'PAID' ? { status: 'PAID', reference: ref } : { status: 'REJECTED', note: ref });
      toast.success(decision === 'PAID' ? 'Payout marked as paid' : 'Payout rejected');
      setDeciding(null);
      setRef('');
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="card p-4">
      <select className="input mb-3 w-auto" aria-label="Payout status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(0); }}>
        <option value="REQUESTED">To pay</option><option value="PAID">Paid</option><option value="REJECTED">Rejected</option><option value="">All</option>
      </select>
      {!result ? <PageLoader /> : !result.content.length ? <EmptyState icon="💸" title="No payouts here" /> : (
        <table className="table-nt">
          <thead><tr><th>Partner</th><th>Amount</th><th>Bank</th><th>Requested</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {result.content.map((p) => (
              <tr key={p.id}>
                <td className="font-semibold">{p.partnerName}</td>
                <td className="font-bold">{money(p.amount)}</td>
                <td className="font-mono text-xs">{p.bankAccountMasked} · {p.bankIfsc}{!p.bankVerified && <span className="block font-sans text-red-600">not verified</span>}</td>
                <td className="text-xs">{formatDateTime(p.requestedAt)}</td>
                <td className="text-xs">{p.status.toLowerCase()}{p.reference && <span className="block font-mono">UTR {p.reference}</span>}{p.note && <span className="block">{p.note}</span>}</td>
                <td className="text-right">{p.status === 'REQUESTED' && <button className="btn-outline px-3 py-1.5" onClick={() => setDeciding(p)}>Process</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {result && <Pagination page={result.page} totalPages={result.totalPages} onChange={setPage} />}
      <Modal open={!!deciding} onClose={() => setDeciding(null)} title={deciding ? `Pay ${money(deciding.amount)} to ${deciding.partnerName}` : ''} size="max-w-md">
        <p className="text-sm text-earth-600">Transfer the amount from the company bank account (NEFT / IMPS / UPI), then record the transaction reference here. To reject, write the reason instead.</p>
        <label className="sr-only" htmlFor="payout-ref">Reference or reason</label>
        <input id="payout-ref" className="input mt-3" maxLength={60} placeholder="UTR / transaction reference, or rejection reason" value={ref} onChange={(e) => setRef(e.target.value)} />
        <div className="mt-3 flex justify-end gap-2">
          <button className="btn-ghost text-red-600" disabled={busy || !ref.trim()} onClick={() => decide('REJECTED')}>Reject</button>
          <button className="btn-primary" disabled={busy || !ref.trim()} onClick={() => decide('PAID')}>{busy && <Spinner className="h-4 w-4 text-white" />} Mark paid</button>
        </div>
      </Modal>
    </div>
  );
}

function SosTab() {
  const [alerts, setAlerts] = useState(null);
  const load = useCallback(() => adminApi.sos().then(setAlerts).catch((e) => toast.error(errorMessage(e))), []);
  useEffect(() => { load(); }, [load]);
  const resolve = async (id) => { try { await adminApi.resolveSos(id); toast.success('Resolved'); load(); } catch (e) { toast.error(errorMessage(e)); } };
  return <div className="card p-4">{alerts ? <SosList alerts={alerts} onResolve={resolve} /> : <PageLoader />}</div>;
}

export default function Staff() {
  const [params] = useSearchParams();
  const [tab, setTab] = useState(params.get('tab') || 'partners');
  const [stores, setStores] = useState([]);
  useEffect(() => { adminApi.stores().then(setStores).catch(() => {}); }, []);
  return (
    <div>
      <AdminPageHeader title="Staff & delivery partners" subtitle="Approve partners, create store managers, pay out earnings, respond to SOS alerts" />
      <div className="mb-4 flex flex-wrap gap-2 text-sm" role="tablist">
        {[['partners', 'Delivery partners'], ['managers', 'Store managers'], ['payouts', 'Payouts'], ['sos', 'SOS alerts']].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`rounded-xl px-4 py-2 font-semibold ${tab === k ? 'bg-leaf-700 text-white' : 'bg-white text-earth-700'}`}>{l}</button>
        ))}
      </div>
      {tab === 'partners' && <PartnersTab stores={stores} initialKyc={params.get('kyc')} />}
      {tab === 'managers' && <ManagersTab stores={stores} />}
      {tab === 'payouts' && <PayoutsTab />}
      {tab === 'sos' && <SosTab />}
    </div>
  );
}
