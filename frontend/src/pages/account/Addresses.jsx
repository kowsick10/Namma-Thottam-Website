import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { userApi } from '../../api/services';
import { errorMessage } from '../../api/client';
import AddressForm from '../../components/AddressForm';
import { ConfirmDialog, EmptyState, Modal, PageLoader } from '../../components/ui';

export default function Addresses() {
  const [list, setList] = useState(null);
  const [editing, setEditing] = useState(null); // null = closed, {} = new, address = edit
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => userApi.addresses().then(setList).catch((e) => toast.error(errorMessage(e))), []);
  useEffect(() => {
    load();
  }, [load]);

  const save = async (form) => {
    if (editing?.id) await userApi.updateAddress(editing.id, form);
    else await userApi.addAddress(form);
    toast.success('Address saved');
    setEditing(null);
    load();
  };

  const remove = async () => {
    setBusy(true);
    try {
      await userApi.deleteAddress(deleting.id);
      toast.success('Address deleted');
      setDeleting(null);
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const makeDefault = (a) =>
    userApi.setDefaultAddress(a.id).then(() => { toast.success('Default address updated'); load(); }).catch((e) => toast.error(errorMessage(e)));

  if (!list) return <PageLoader />;

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-extrabold">Saved addresses</h1>
        <button className="btn-primary" onClick={() => setEditing({})}><Plus className="h-4 w-4" /> Add address</button>
      </div>
      {list.length === 0 ? (
        <EmptyState icon="🏡" title="No saved addresses" message="Add an address for faster checkout." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {list.map((a) => (
            <div key={a.id} className="card p-4 text-sm">
              <div className="flex items-start justify-between">
                <p className="font-bold">{a.label} {a.defaultAddress && <span className="chip ml-1 bg-leaf-100 text-leaf-800">Default</span>}</p>
                <div className="flex gap-1">
                  <button className="rounded-lg p-1.5 hover:bg-earth-100" onClick={() => setEditing(a)} aria-label="Edit address"><Pencil className="h-4 w-4" /></button>
                  <button className="rounded-lg p-1.5 text-red-600 hover:bg-red-50" onClick={() => setDeleting(a)} aria-label="Delete address"><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
              <p className="mt-1">{a.fullName} · {a.phone}</p>
              <p className="text-earth-500">{[a.line1, a.line2, a.landmark, a.city, a.district, a.state].filter(Boolean).join(', ')} - {a.pincode}</p>
              {!a.defaultAddress && <button className="mt-2 text-xs font-semibold text-leaf-700" onClick={() => makeDefault(a)}>Set as default</button>}
            </div>
          ))}
        </div>
      )}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing?.id ? 'Edit address' : 'Add address'} size="max-w-2xl">
        {editing !== null && <AddressForm initial={editing} onSubmit={save} onCancel={() => setEditing(null)} />}
      </Modal>
      <ConfirmDialog open={!!deleting} title="Delete address?" message="This address will be removed from your account."
        confirmLabel="Delete" danger busy={busy} onConfirm={remove} onClose={() => setDeleting(null)} />
    </div>
  );
}
