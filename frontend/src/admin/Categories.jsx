import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { adminApi } from '../api/services';
import { errorMessage } from '../api/client';
import { ConfirmDialog, Field, Modal, PageLoader, Spinner, Toggle } from '../components/ui';
import { assetUrl } from '../utils/format';
import { AdminPageHeader } from './AdminLayout';
import ImageUploadField from './ImageUploadField';

const EMPTY = { name: '', description: '', imageUrl: '', icon: '🌱', displayOrder: 0, active: true };

export default function Categories() {
  const [list, setList] = useState(null);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => adminApi.categories().then(setList).catch((e) => toast.error(errorMessage(e))), []);
  useEffect(() => { load(); }, [load]);

  const save = async (e) => {
    e.preventDefault();
    if (!editing.name.trim()) return toast.error('Name is required');
    setBusy(true);
    try {
      const body = { ...editing, displayOrder: Number(editing.displayOrder) || 0 };
      if (editing.id) await adminApi.updateCategory(editing.id, body);
      else await adminApi.createCategory(body);
      toast.success('Category saved');
      setEditing(null);
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  const remove = async () => {
    setBusy(true);
    try {
      await adminApi.deleteCategory(deleting.id);
      toast.success('Category deleted');
      setDeleting(null);
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (!list) return <PageLoader />;

  return (
    <div>
      <AdminPageHeader title="Categories" subtitle="Organise how customers browse"
        actions={<button className="btn-primary" onClick={() => setEditing({ ...EMPTY })}><Plus className="h-4 w-4" /> Add category</button>} />
      <div className="card overflow-x-auto">
        <table className="table-nt">
          <thead><tr><th>Order</th><th>Category</th><th>Slug</th><th>Status</th><th /></tr></thead>
          <tbody>
            {list.map((c) => (
              <tr key={c.id}>
                <td>{c.displayOrder}</td>
                <td>
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl bg-leaf-50 text-2xl">
                      {c.imageUrl ? <img src={assetUrl(c.imageUrl)} alt="" className="h-full w-full object-cover" /> : c.icon}
                    </span>
                    <div><p className="font-semibold">{c.name}</p><p className="max-w-md truncate text-xs text-earth-400">{c.description}</p></div>
                  </div>
                </td>
                <td className="text-xs text-earth-500">{c.slug}</td>
                <td>{c.active ? <span className="chip bg-leaf-100 text-leaf-800">Active</span> : <span className="chip bg-earth-100 text-earth-500">Hidden</span>}</td>
                <td className="whitespace-nowrap text-right">
                  <button className="rounded-lg p-2 hover:bg-earth-100" onClick={() => setEditing({ ...c, imageUrl: c.imageUrl || '', description: c.description || '' })} aria-label="Edit"><Pencil className="h-4 w-4" /></button>
                  <button className="rounded-lg p-2 text-red-600 hover:bg-red-50" onClick={() => setDeleting(c)} aria-label="Delete"><Trash2 className="h-4 w-4" /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit category' : 'Add category'}>
        {editing && (
          <form onSubmit={save} className="space-y-3">
            <div className="grid grid-cols-[1fr_90px_90px] gap-3">
              <Field label="Name"><input className="input" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></Field>
              <Field label="Icon"><input className="input text-center text-xl" maxLength={4} value={editing.icon || ''} onChange={(e) => setEditing({ ...editing, icon: e.target.value })} /></Field>
              <Field label="Order"><input className="input" type="number" min="0" value={editing.displayOrder} onChange={(e) => setEditing({ ...editing, displayOrder: e.target.value })} /></Field>
            </div>
            <Field label="Description"><textarea className="input" rows={2} value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></Field>
            <Field label="Image (optional, replaces the icon)"><ImageUploadField folder="categories" value={editing.imageUrl} onChange={(url) => setEditing({ ...editing, imageUrl: url })} /></Field>
            <Toggle checked={editing.active} onChange={(v) => setEditing({ ...editing, active: v })} label="Active" />
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setEditing(null)}>Cancel</button>
              <button className="btn-primary" disabled={busy}>{busy && <Spinner className="h-4 w-4 text-white" />} Save</button>
            </div>
          </form>
        )}
      </Modal>
      <ConfirmDialog open={!!deleting} title="Delete category?" danger busy={busy} confirmLabel="Delete" onConfirm={remove} onClose={() => setDeleting(null)}
        message={`"${deleting?.name}" can only be deleted if it has no products. Otherwise mark it inactive.`} />
    </div>
  );
}
