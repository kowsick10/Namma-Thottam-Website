import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Search } from 'lucide-react';
import { adminApi } from '../api/services';
import { errorMessage } from '../api/client';
import { ConfirmDialog, PageLoader, Pagination } from '../components/ui';
import { formatDate } from '../utils/format';
import { AdminPageHeader } from './AdminLayout';

export default function Customers() {
  const [filters, setFilters] = useState({ q: '', page: 0 });
  const [search, setSearch] = useState('');
  const [result, setResult] = useState(null);
  const [target, setTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    adminApi.customers({ q: filters.q || undefined, page: filters.page, size: 20 }).then(setResult).catch((e) => toast.error(errorMessage(e)));
  }, [filters]);
  useEffect(() => {
    load();
  }, [load]);

  const toggle = async () => {
    setBusy(true);
    try {
      await adminApi.setCustomerStatus(target.id, !target.enabled);
      toast.success(target.enabled ? 'Account disabled' : 'Account enabled');
      setTarget(null);
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <AdminPageHeader title="Customers" subtitle={result ? `${result.totalElements} registered customers` : ''} />
      <form className="card mb-4 flex gap-2 p-3" onSubmit={(e) => { e.preventDefault(); setFilters({ q: search, page: 0 }); }}>
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-earth-400" />
          <input className="input pl-9" placeholder="Search by name, email or phone" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <button className="btn-outline">Search</button>
      </form>
      {!result ? <PageLoader /> : (
        <div className="card overflow-x-auto">
          <table className="table-nt">
            <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Addresses</th><th>Joined</th><th>Status</th><th /></tr></thead>
            <tbody>
              {result.content.map((c) => (
                <tr key={c.id}>
                  <td className="font-semibold">{c.fullName}</td>
                  <td>{c.email}</td>
                  <td>{c.phone}</td>
                  <td>{c.addressCount}</td>
                  <td className="whitespace-nowrap">{formatDate(c.createdAt)}</td>
                  <td>{c.enabled ? <span className="chip bg-leaf-100 text-leaf-800">Active</span> : <span className="chip bg-red-100 text-red-700">Disabled</span>}</td>
                  <td className="text-right">
                    <button className={c.enabled ? 'btn-ghost px-3 py-1.5 text-red-600' : 'btn-ghost px-3 py-1.5 text-leaf-700'} onClick={() => setTarget(c)}>
                      {c.enabled ? 'Disable' : 'Enable'}
                    </button>
                  </td>
                </tr>
              ))}
              {result.content.length === 0 && <tr><td colSpan={7} className="py-10 text-center text-earth-400">No customers found</td></tr>}
            </tbody>
          </table>
          <div className="pb-3"><Pagination page={result.page} totalPages={result.totalPages} onChange={(page) => setFilters({ ...filters, page })} /></div>
        </div>
      )}
      <ConfirmDialog open={!!target} busy={busy} danger={target?.enabled} onConfirm={toggle} onClose={() => setTarget(null)}
        title={target?.enabled ? 'Disable account?' : 'Enable account?'} confirmLabel={target?.enabled ? 'Disable' : 'Enable'}
        message={target?.enabled ? `${target?.fullName} will be logged out and unable to login or place orders.` : `${target?.fullName} will be able to login again.`} />
    </div>
  );
}
