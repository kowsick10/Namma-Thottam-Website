import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Search } from 'lucide-react';
import { adminApi } from '../api/services';
import { errorMessage } from '../api/client';
import { PageLoader, Pagination, Spinner } from '../components/ui';
import { formatDateTime } from '../utils/format';
import { AdminPageHeader } from './AdminLayout';

function StockRow({ item, onSaved }) {
  const [qty, setQty] = useState(String(item.quantity));
  const [threshold, setThreshold] = useState(String(item.lowStockThreshold));
  const [busy, setBusy] = useState(false);
  const dirty = qty !== String(item.quantity) || threshold !== String(item.lowStockThreshold);

  const save = async () => {
    if (!(Number(qty) >= 0) || !(Number(threshold) >= 0)) return toast.error('Enter valid numbers');
    setBusy(true);
    try {
      onSaved(await adminApi.updateInventory(item.productId, { quantity: Number(qty), lowStockThreshold: Number(threshold) }));
      toast.success(`Stock updated for ${item.productName}`);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  return (
    <tr className={item.lowStock ? 'bg-amber-50/50' : ''}>
      <td><p className="font-semibold">{item.productName}</p>{!item.active && <span className="text-xs text-earth-400">Hidden product</span>}</td>
      <td>{item.categoryName}</td>
      <td>
        <div className="flex items-center gap-1">
          <button className="btn-ghost h-8 w-8 p-0" onClick={() => setQty(String(Math.max(0, Number(qty) - 1)))}>-</button>
          <input className="input w-20 py-1.5 text-center" type="number" min="0" value={qty} onChange={(e) => setQty(e.target.value)} />
          <button className="btn-ghost h-8 w-8 p-0" onClick={() => setQty(String(Number(qty) + 1))}>+</button>
        </div>
      </td>
      <td><input className="input w-20 py-1.5 text-center" type="number" min="0" value={threshold} onChange={(e) => setThreshold(e.target.value)} /></td>
      <td>{item.quantity === 0 ? <span className="chip bg-red-100 text-red-700">Out of stock</span> : item.lowStock ? <span className="chip bg-amber-100 text-amber-800">Low</span> : <span className="chip bg-leaf-100 text-leaf-800">OK</span>}</td>
      <td className="whitespace-nowrap text-xs text-earth-400">{formatDateTime(item.updatedAt)}</td>
      <td><button className="btn-primary px-3 py-1.5" disabled={!dirty || busy} onClick={save}>{busy ? <Spinner className="h-4 w-4 text-white" /> : 'Save'}</button></td>
    </tr>
  );
}

export default function Inventory() {
  const [params] = useSearchParams();
  const [filters, setFilters] = useState({ q: '', lowOnly: params.get('lowOnly') === 'true', page: 0 });
  const [search, setSearch] = useState('');
  const [result, setResult] = useState(null);

  const load = useCallback(() => {
    adminApi.inventory({ q: filters.q || undefined, lowOnly: filters.lowOnly, page: filters.page, size: 25 })
      .then(setResult).catch((e) => toast.error(errorMessage(e)));
  }, [filters]);
  useEffect(() => {
    load();
  }, [load]);

  const replace = (updated) =>
    setResult((r) => ({ ...r, content: r.content.map((i) => (i.productId === updated.productId ? updated : i)) }));

  return (
    <div>
      <AdminPageHeader title="Inventory" subtitle="Keep stock levels accurate - customers can only order what is in stock" />
      <div className="card mb-4 flex flex-wrap items-center gap-3 p-3">
        <form className="flex flex-1 gap-2" onSubmit={(e) => { e.preventDefault(); setFilters({ ...filters, q: search, page: 0 }); }}>
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-earth-400" />
            <input className="input pl-9" placeholder="Search product" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <button className="btn-outline">Search</button>
        </form>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="accent-leaf-600" checked={filters.lowOnly} onChange={(e) => setFilters({ ...filters, lowOnly: e.target.checked, page: 0 })} />
          Low stock only
        </label>
      </div>
      {!result ? <PageLoader /> : (
        <div className="card overflow-x-auto">
          <table className="table-nt">
            <thead><tr><th>Product</th><th>Category</th><th>In stock</th><th>Alert at</th><th>Level</th><th>Updated</th><th /></tr></thead>
            <tbody>
              {result.content.map((i) => <StockRow key={`${i.productId}-${i.updatedAt}`} item={i} onSaved={replace} />)}
              {result.content.length === 0 && <tr><td colSpan={7} className="py-10 text-center text-earth-400">Nothing to show</td></tr>}
            </tbody>
          </table>
          <div className="pb-3"><Pagination page={result.page} totalPages={result.totalPages} onChange={(page) => setFilters({ ...filters, page })} /></div>
        </div>
      )}
    </div>
  );
}
