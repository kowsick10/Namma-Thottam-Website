import { useEffect, useState } from 'react';
import { CheckCircle2, MapPin, XCircle } from 'lucide-react';
import { Modal, Spinner } from '../ui';
import { useLocationCtx } from '../../context/LocationContext';
import { errorMessage } from '../../api/client';
import { TN_PINCODE } from '../../utils/format';

const POPULAR = [
  ['600017', 'T. Nagar, Chennai'],
  ['600020', 'Adyar, Chennai'],
  ['641012', 'Gandhipuram, Coimbatore'],
  ['625001', 'Madurai'],
  ['620001', 'Tiruchirappalli'],
  ['636001', 'Salem'],
];

export default function LocationModal() {
  const { pickerOpen, closePicker, checkPincode, location } = useLocationCtx();
  const [pin, setPin] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (pickerOpen) {
      setPin(location?.pincode || '');
      setResult(null);
      setError('');
    }
  }, [pickerOpen, location]);

  const check = async (value = pin) => {
    setError('');
    setResult(null);
    if (!TN_PINCODE.test(value)) {
      setError('Enter a valid 6-digit Tamil Nadu PIN code (starts with 60-64)');
      return;
    }
    setBusy(true);
    try {
      const info = await checkPincode(value);
      setResult(info);
      if (info.serviceable) setTimeout(closePicker, 900);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={pickerOpen} onClose={closePicker} title="Choose your delivery location">
      <p className="text-sm text-earth-500">We deliver farm-fresh products across Tamil Nadu. Same-day delivery in select areas.</p>
      <form
        className="mt-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          check();
        }}
      >
        <div className="relative flex-1">
          <MapPin className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-leaf-600" />
          <input
            className="input pl-9"
            inputMode="numeric"
            maxLength={6}
            placeholder="Enter PIN code e.g. 600017"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
            autoFocus
          />
        </div>
        <button className="btn-primary" disabled={busy}>
          {busy ? <Spinner className="h-4 w-4 text-white" /> : 'Check'}
        </button>
      </form>
      {error && <p className="field-error mt-2">{error}</p>}

      {result && (
        <div className={`mt-4 flex gap-3 rounded-2xl p-3 text-sm ${result.serviceable ? 'bg-leaf-50 text-leaf-800' : 'bg-red-50 text-red-700'}`}>
          {result.serviceable ? <CheckCircle2 className="h-5 w-5 shrink-0" /> : <XCircle className="h-5 w-5 shrink-0" />}
          <div>
            {result.serviceable && <p className="font-semibold">{result.areaName}, {result.district}</p>}
            <p>{result.message}</p>
          </div>
        </div>
      )}

      <div className="mt-5">
        <p className="label">Popular locations</p>
        <div className="flex flex-wrap gap-2">
          {POPULAR.map(([code, name]) => (
            <button
              key={code}
              type="button"
              onClick={() => {
                setPin(code);
                check(code);
              }}
              className="rounded-full border border-earth-200 px-3 py-1 text-xs font-medium text-earth-700 hover:border-leaf-500 hover:text-leaf-700"
            >
              {name} · {code}
            </button>
          ))}
        </div>
      </div>
    </Modal>
  );
}
