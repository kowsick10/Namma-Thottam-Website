import { useState } from 'react';
import toast from 'react-hot-toast';
import { ImagePlus, X } from 'lucide-react';
import { adminApi } from '../api/services';
import { errorMessage } from '../api/client';
import { Spinner } from '../components/ui';
import { assetUrl } from '../utils/format';

/** Uploads an image to /api/admin/uploads and returns its URL through onChange. */
export default function ImageUploadField({ value, onChange, folder }) {
  const [busy, setBusy] = useState(false);
  const upload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      const res = await adminApi.upload(file, folder);
      onChange(res.url);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex items-center gap-3">
      {value ? (
        <div className="relative h-20 w-32 overflow-hidden rounded-xl ring-1 ring-earth-100">
          <img src={assetUrl(value)} alt="" className="h-full w-full object-cover" />
          <button type="button" onClick={() => onChange('')} className="absolute right-1 top-1 rounded-full bg-black/60 p-0.5 text-white" aria-label="Remove image"><X className="h-3.5 w-3.5" /></button>
        </div>
      ) : (
        <label className="flex h-20 w-32 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-earth-200 text-xs text-earth-500 hover:border-leaf-500">
          {busy ? <Spinner /> : <><ImagePlus className="mb-1 h-5 w-5" /> Upload image</>}
          <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={upload} disabled={busy} />
        </label>
      )}
    </div>
  );
}
