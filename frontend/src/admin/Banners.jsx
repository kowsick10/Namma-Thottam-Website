import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { adminApi } from '../api/services';
import { errorMessage } from '../api/client';
import { ConfirmDialog, Field, Modal, PageLoader, Spinner, Toggle } from '../components/ui';
import { AdminPageHeader } from './AdminLayout';
import ImageUploadField from './ImageUploadField';
import BannerCarousel from '../components/BannerCarousel';

const EMPTY = { title: '', subtitle: '', imageUrl: '', linkUrl: '/products', bgColor: '#2e7d32', displayOrder: 0, active: true };

export default function Banners() {
  const [list, setList] = useState(null);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => adminApi.banners().then(setList).catch((e) => toast.error(errorMessage(e))), []);
  useEffect(() => { load(); }, [load]);

  const save = async (e) => {
    e.preventDefault();
    if (!editing.title.trim()) return toast.error('Title is required');
    setBusy(true);
    try {
      const body = { ...editing, displayOrder: Number(editing.displayOrder) || 0 };
      if (editing.id) await adminApi.updateBanner(editing.id, body);
      else await adminApi.createBanner(body);
      toast.success('Banner saved');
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
      await adminApi.deleteBanner(deleting.id);
      toast.success('Banner deleted');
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
      <AdminPageHeader title="Website banners" subtitle="Promotional banners on the home page"
        actions={<button className="btn-primary" onClick={() => setEditing({ ...EMPTY })}><Plus className="h-4 w-4" /> Add banner</button>} />
      <div className="grid gap-4 md:grid-cols-2">
        {list.map((b) => (
          <div key={b.id} className="card overflow-hidden">
            <div className="pointer-events-none"><BannerCarousel banners={[b]} /></div>
            <div className="flex items-center justify-between p-3 text-sm">
              <span>Order {b.displayOrder} · {b.active ? <span className="chip bg-leaf-100 text-leaf-800">Active</span> : <span className="chip bg-earth-100 text-earth-500">Hidden</span>} · links to <code>{b.linkUrl}</code></span>
              <span>
                <button className="rounded-lg p-2 hover:bg-earth-100" onClick={() => setEditing({ ...b, imageUrl: b.imageUrl || '', subtitle: b.subtitle || '' })} aria-label="Edit"><Pencil className="h-4 w-4" /></button>
                <button className="rounded-lg p-2 text-red-600 hover:bg-red-50" onClick={() => setDeleting(b)} aria-label="Delete"><Trash2 className="h-4 w-4" /></button>
              </span>
            </div>
          </div>
        ))}
      </div>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit banner' : 'Add banner'} size="max-w-2xl">
        {editing && (
          <form onSubmit={save} className="space-y-3">
            <Field label="Title"><input className="input" value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} /></Field>
            <Field label="Subtitle"><input className="input" value={editing.subtitle} onChange={(e) => setEditing({ ...editing, subtitle: e.target.value })} /></Field>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Link (page path)"><input className="input" value={editing.linkUrl || ''} onChange={(e) => setEditing({ ...editing, linkUrl: e.target.value })} /></Field>
              <Field label="Background colour"><input className="input h-[42px] p-1" type="color" value={editing.bgColor} onChange={(e) => setEditing({ ...editing, bgColor: e.target.value })} /></Field>
              <Field label="Display order"><input className="input" type="number" min="0" value={editing.displayOrder} onChange={(e) => setEditing({ ...editing, displayOrder: e.target.value })} /></Field>
            </div>
            <Field label="Background image (optional)"><ImageUploadField folder="banners" value={editing.imageUrl} onChange={(url) => setEditing({ ...editing, imageUrl: url })} /></Field>
            <Toggle checked={editing.active} onChange={(v) => setEditing({ ...editing, active: v })} label="Active" />
            <div className="pointer-events-none"><BannerCarousel banners={[{ ...editing, id: 'preview' }]} /></div>
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setEditing(null)}>Cancel</button><button className="btn-primary" disabled={busy}>{busy && <Spinner className="h-4 w-4 text-white" />} Save</button></div>
          </form>
        )}
      </Modal>
      <ConfirmDialog open={!!deleting} danger busy={busy} title="Delete banner?" message={`"${deleting?.title}" will be removed from the home page.`} confirmLabel="Delete" onConfirm={remove} onClose={() => setDeleting(null)} />
    </div>
  );
}
