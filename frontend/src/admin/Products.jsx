import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { ImagePlus, Pencil, Plus, Search, Star, Trash2 } from 'lucide-react';
import { adminApi } from '../api/services';
import { errorMessage, fieldErrors } from '../api/client';
import ProductImage from '../components/ProductImage';
import { ConfirmDialog, Field, Modal, PageLoader, Pagination, Spinner, Toggle } from '../components/ui';
import { money } from '../utils/format';
import { AdminPageHeader } from './AdminLayout';

const UNITS = ['KG', 'GRAM', 'LITRE', 'ML', 'PIECE', 'PACKET', 'BUNCH', 'DOZEN'];
const EMPTY = {
  name: '', description: '', categoryId: '', price: '', discountPrice: '', unitQuantity: '1', unit: 'KG',
  stockQuantity: '0', lowStockThreshold: '10', bestSeller: false, todaysSpecial: false, recommended: false, active: true, barcode: '',
};

function ProductForm({ product, categories, onSaved, onClose }) {
  const [form, setForm] = useState(() =>
    product
      ? {
          ...EMPTY, ...product, categoryId: product.categoryId, discountPrice: product.discountPrice ?? '',
          price: String(product.price), unitQuantity: String(product.unitQuantity), stockQuantity: String(product.stockQuantity),
          description: product.description || '', barcode: product.barcode || '',
        }
      : { ...EMPTY, categoryId: categories[0]?.id || '' },
  );
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    const v = {};
    if (!form.name.trim()) v.name = 'Required';
    if (!(Number(form.price) >= 0) || form.price === '') v.price = 'Enter a price';
    if (form.discountPrice !== '' && Number(form.discountPrice) >= Number(form.price)) v.discountPrice = 'Must be lower than price';
    if (!(Number(form.unitQuantity) > 0)) v.unitQuantity = 'Must be > 0';
    if (!(Number(form.stockQuantity) >= 0)) v.stockQuantity = 'Must be 0 or more';
    setErrors(v);
    if (Object.keys(v).length) return;
    const body = {
      name: form.name.trim(), description: form.description, categoryId: Number(form.categoryId),
      price: Number(form.price), discountPrice: form.discountPrice === '' ? null : Number(form.discountPrice),
      unitQuantity: Number(form.unitQuantity), unit: form.unit, stockQuantity: Number(form.stockQuantity),
      lowStockThreshold: Number(form.lowStockThreshold || 10), bestSeller: form.bestSeller, todaysSpecial: form.todaysSpecial,
      recommended: form.recommended, active: form.active, barcode: form.barcode.trim(),
    };
    setBusy(true);
    try {
      const saved = product ? await adminApi.updateProduct(product.id, body) : await adminApi.createProduct(body);
      toast.success(product ? 'Product updated' : 'Product created - now add images');
      onSaved(saved);
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3" noValidate>
      <Field label="Product name" error={errors.name}><input className="input" value={form.name} onChange={set('name')} /></Field>
      <Field label="Description"><textarea className="input" rows={3} value={form.description} onChange={set('description')} /></Field>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Category" error={errors.categoryId}>
          <select className="input" value={form.categoryId} onChange={set('categoryId')}>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Price (MRP ₹)" error={errors.price}><input className="input" type="number" min="0" step="0.01" value={form.price} onChange={set('price')} /></Field>
        <Field label="Discount price (₹)" error={errors.discountPrice} hint="Leave empty for no discount"><input className="input" type="number" min="0" step="0.01" value={form.discountPrice} onChange={set('discountPrice')} /></Field>
        <Field label="Quantity per unit" error={errors.unitQuantity}><input className="input" type="number" min="0.01" step="0.01" value={form.unitQuantity} onChange={set('unitQuantity')} /></Field>
        <Field label="Barcode / SKU" error={errors.barcode} hint="Scanned by the store when picking"><input className="input" maxLength={32} value={form.barcode} onChange={set('barcode')} /></Field>
        <Field label="Unit"><select className="input" value={form.unit} onChange={set('unit')}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select></Field>
        <Field label="Stock" error={errors.stockQuantity}><input className="input" type="number" min="0" value={form.stockQuantity} onChange={set('stockQuantity')} /></Field>
        <Field label="Low stock alert at"><input className="input" type="number" min="0" value={form.lowStockThreshold} onChange={set('lowStockThreshold')} /></Field>
      </div>
      <div className="flex flex-wrap gap-5 pt-1">
        <Toggle checked={form.active} onChange={(v) => setForm({ ...form, active: v })} label="Active (visible)" />
        <Toggle checked={form.bestSeller} onChange={(v) => setForm({ ...form, bestSeller: v })} label="Best seller" />
        <Toggle checked={form.todaysSpecial} onChange={(v) => setForm({ ...form, todaysSpecial: v })} label="Today's special" />
        <Toggle checked={form.recommended} onChange={(v) => setForm({ ...form, recommended: v })} label="Recommended" />
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn-primary" disabled={busy}>{busy && <Spinner className="h-4 w-4 text-white" />} Save product</button>
      </div>
    </form>
  );
}

function ImageManager({ product, onChange }) {
  const [busy, setBusy] = useState(false);
  const upload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return toast.error('Image must be under 5 MB');
    setBusy(true);
    try {
      onChange(await adminApi.uploadProductImage(product.id, file));
      toast.success('Image uploaded');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
    return undefined;
  };
  const act = (fn, msg) => fn().then((p) => { onChange(p); toast.success(msg); }).catch((err) => toast.error(errorMessage(err)));

  return (
    <div>
      <p className="label">Images (first image is shown on product cards)</p>
      <div className="flex flex-wrap gap-3">
        {product.images.map((img, i) => (
          <div key={img.id} className="group relative h-24 w-24 overflow-hidden rounded-xl ring-1 ring-earth-100">
            <ProductImage src={img.url} name={product.name} />
            {i === 0 && <span className="absolute left-1 top-1 chip bg-leaf-600 text-[10px] text-white">Main</span>}
            <div className="absolute inset-x-0 bottom-0 flex justify-center gap-1 bg-black/50 py-1 opacity-0 transition group-hover:opacity-100">
              {i > 0 && <button type="button" className="rounded p-1 text-white hover:bg-white/20" title="Make main" onClick={() => act(() => adminApi.primaryProductImage(product.id, img.id), 'Main image updated')}><Star className="h-3.5 w-3.5" /></button>}
              <button type="button" className="rounded p-1 text-white hover:bg-white/20" title="Delete" onClick={() => act(() => adminApi.deleteProductImage(product.id, img.id), 'Image removed')}><Trash2 className="h-3.5 w-3.5" /></button>
            </div>
          </div>
        ))}
        {product.images.length < 6 && (
          <label className="flex h-24 w-24 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-earth-200 text-xs text-earth-500 hover:border-leaf-500 hover:text-leaf-700">
            {busy ? <Spinner /> : <><ImagePlus className="mb-1 h-5 w-5" /> Upload</>}
            <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={upload} disabled={busy} />
          </label>
        )}
      </div>
      <p className="mt-1 text-xs text-earth-400">JPG, PNG, WEBP or GIF · max 5 MB · up to 6 images</p>
    </div>
  );
}

export default function Products() {
  const [categories, setCategories] = useState([]);
  const [filters, setFilters] = useState({ q: '', category: '', page: 0 });
  const [search, setSearch] = useState('');
  const [result, setResult] = useState(null);
  const [editing, setEditing] = useState(null); // null closed, {} new, product
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    adminApi.categories().then(setCategories).catch((e) => toast.error(errorMessage(e)));
  }, []);

  const load = useCallback(() => {
    adminApi.products({ q: filters.q || undefined, category: filters.category || undefined, page: filters.page, size: 20 })
      .then(setResult).catch((e) => toast.error(errorMessage(e)));
  }, [filters]);
  useEffect(() => {
    load();
  }, [load]);

  const remove = async () => {
    setBusy(true);
    try {
      await adminApi.deleteProduct(deleting.id);
      toast.success(deleting.soldCount > 0 ? 'Product has order history - it was deactivated' : 'Product deleted');
      setDeleting(null);
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <AdminPageHeader title="Products" subtitle="Add, edit and manage your catalogue"
        actions={<button className="btn-primary" onClick={() => setEditing({})}><Plus className="h-4 w-4" /> Add product</button>} />

      <div className="card mb-4 flex flex-wrap gap-2 p-3">
        <form className="flex flex-1 gap-2" onSubmit={(e) => { e.preventDefault(); setFilters({ ...filters, q: search, page: 0 }); }}>
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-earth-400" />
            <input className="input pl-9" placeholder="Search products" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <button className="btn-outline">Search</button>
        </form>
        <select className="input w-auto" value={filters.category} onChange={(e) => setFilters({ ...filters, category: e.target.value, page: 0 })}>
          <option value="">All categories</option>
          {categories.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
        </select>
      </div>

      {!result ? <PageLoader /> : (
        <div className="card overflow-x-auto">
          <table className="table-nt">
            <thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Flags</th><th>Status</th><th /></tr></thead>
            <tbody>
              {result.content.map((p) => (
                <tr key={p.id}>
                  <td>
                    <div className="flex items-center gap-3">
                      <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg"><ProductImage src={p.imageUrl} name={p.name} categoryIcon={p.categoryIcon} emojiSize="text-xl" /></div>
                      <div><p className="font-semibold">{p.name}</p><p className="text-xs text-earth-400">{p.unitLabel} · sold {p.soldCount}</p></div>
                    </div>
                  </td>
                  <td>{p.categoryName}</td>
                  <td><b>{money(p.sellingPrice)}</b>{p.discountPercent > 0 && <p className="text-xs text-earth-400 line-through">{money(p.price)}</p>}</td>
                  <td className={p.stockQuantity <= 10 ? 'font-bold text-orange-600' : ''}>{p.stockQuantity}</td>
                  <td className="space-x-1 text-xs">
                    {p.bestSeller && <span className="chip bg-amber-50 text-amber-700">Best</span>}
                    {p.todaysSpecial && <span className="chip bg-leaf-50 text-leaf-700">Special</span>}
                    {p.recommended && <span className="chip bg-earth-100 text-earth-700">Reco</span>}
                  </td>
                  <td>{p.active ? <span className="chip bg-leaf-100 text-leaf-800">Active</span> : <span className="chip bg-earth-100 text-earth-500">Hidden</span>}</td>
                  <td className="whitespace-nowrap text-right">
                    <button className="rounded-lg p-2 hover:bg-earth-100" onClick={() => setEditing(p)} aria-label="Edit"><Pencil className="h-4 w-4" /></button>
                    <button className="rounded-lg p-2 text-red-600 hover:bg-red-50" onClick={() => setDeleting(p)} aria-label="Delete"><Trash2 className="h-4 w-4" /></button>
                  </td>
                </tr>
              ))}
              {result.content.length === 0 && <tr><td colSpan={7} className="py-10 text-center text-earth-400">No products found</td></tr>}
            </tbody>
          </table>
          <div className="pb-3"><Pagination page={result.page} totalPages={result.totalPages} onChange={(page) => setFilters({ ...filters, page })} /></div>
        </div>
      )}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing?.id ? `Edit ${editing.name}` : 'Add product'} size="max-w-3xl">
        {editing !== null && (
          <div className="space-y-5">
            {editing.id && <ImageManager product={editing} onChange={(p) => { setEditing(p); load(); }} />}
            <ProductForm key={editing.id || 'new'} product={editing.id ? editing : null} categories={categories}
              onClose={() => setEditing(null)}
              onSaved={(p) => { load(); setEditing(editing.id ? null : p); }} />
          </div>
        )}
      </Modal>
      <ConfirmDialog open={!!deleting} title="Delete product?" danger busy={busy} confirmLabel="Delete" onConfirm={remove} onClose={() => setDeleting(null)}
        message={deleting?.soldCount > 0 ? `"${deleting?.name}" has been ordered before, so it will be hidden (deactivated) to keep order history intact.` : `"${deleting?.name}" will be permanently deleted.`} />
    </div>
  );
}
