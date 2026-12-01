import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Bike, KeyRound, Phone, Star } from 'lucide-react';
import { orderApi } from '../api/services';
import { errorMessage } from '../api/client';
import { usePolling } from '../hooks/usePolling';
import { formatTime } from '../utils/format';
import { Spinner } from './ui';

const VEHICLE = { BICYCLE: 'Bicycle', ELECTRIC_SCOOTER: 'E-scooter', MOTORCYCLE: 'Motorcycle' };

/** OpenStreetMap embed centred on the partner (no API key needed). */
function LiveMap({ lat, lng }) {
  const d = 0.008;
  const bbox = [lng - d, lat - d, lng + d, lat + d].join(',');
  return (
    <iframe title="Delivery partner location" className="h-56 w-full rounded-2xl border border-earth-100" loading="lazy"
      src={`https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lng}`} />
  );
}

function Rating({ orderNumber, onRated }) {
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try {
      onRated(await orderApi.rate(orderNumber, stars, comment.trim() || null));
      toast.success('Thank you for the feedback!');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-2">
      <p className="font-semibold">How was your delivery?</p>
      <div className="flex gap-1" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} role="radio" aria-checked={stars === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => setStars(n)}>
            <Star className={`h-8 w-8 ${n <= stars ? 'fill-sun-400 text-sun-500' : 'text-earth-200'}`} />
          </button>
        ))}
      </div>
      {stars > 0 && (
        <>
          <textarea className="input" rows={2} maxLength={500} placeholder="Anything to share? (optional)" aria-label="Comment" value={comment} onChange={(e) => setComment(e.target.value)} />
          <button className="btn-primary" onClick={submit} disabled={busy}>{busy && <Spinner className="h-4 w-4 text-white" />} Submit rating</button>
        </>
      )}
    </div>
  );
}

/** Delivery partner, live location, delivery OTP and rating for one of the customer's orders. */
export default function DeliveryTracking({ order }) {
  const [t, setT] = useState(null);
  const active = !['DELIVERED', 'CANCELLED'].includes(order.status);
  const load = useCallback(() => orderApi.tracking(order.orderNumber).then(setT).catch(() => {}), [order.orderNumber]);
  // poll while the order is moving; refetch on every status change (e.g. to show the rating once delivered)
  usePolling(load, order.status === 'OUT_FOR_DELIVERY' ? 10000 : 30000, active);
  useEffect(() => { load(); }, [load, order.status]);

  if (!t || order.status === 'CANCELLED') return null;
  const p = t.partner;
  if (!t.deliveryOtp && !p && !t.canRate && !t.rating) return null;

  return (
    <div className="card space-y-4 p-5">
      <h2 className="font-bold">Delivery</h2>
      {t.deliveryOtp && (
        <div className="flex items-center gap-4 rounded-2xl bg-leaf-50 p-4">
          <KeyRound className="h-6 w-6 text-leaf-700" aria-hidden="true" />
          <div>
            <p className="text-sm text-earth-600">Share this code with the delivery partner only when you receive your order</p>
            <p className="font-mono text-3xl font-extrabold tracking-[0.4em]" aria-label={`Delivery code ${t.deliveryOtp.split('').join(' ')}`}>{t.deliveryOtp}</p>
          </div>
        </div>
      )}
      {p && (
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-sky-100 text-sky-700"><Bike className="h-5 w-5" aria-hidden="true" /></span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{p.name}</p>
            <p className="text-sm text-earth-500">
              {VEHICLE[p.vehicleType]}{p.vehicleNumber && ` · ${p.vehicleNumber}`}
              {t.assignmentStatus === 'ACCEPTED' && ' · collecting your order from the store'}
              {t.assignmentStatus === 'PICKED_UP' && ' · on the way'}
            </p>
          </div>
          {p.phone && <a className="btn-outline px-3 py-1.5" href={`tel:${p.phone}`}><Phone className="h-4 w-4" /> Call</a>}
        </div>
      )}
      {p?.latitude != null && (
        <div>
          <LiveMap lat={Number(p.latitude)} lng={Number(p.longitude)} />
          <p className="mt-1 text-xs text-earth-400">Location updated {p.locationAt ? formatTime(p.locationAt.slice(11, 16)) : ''}. Refreshes every 10 seconds.</p>
        </div>
      )}
      {t.assignmentStatus === 'PICKED_UP' && p?.latitude == null && <p className="text-sm text-earth-500">Live location will appear once the partner's phone shares GPS.</p>}
      {t.canRate && <Rating orderNumber={order.orderNumber} onRated={setT} />}
      {t.rating && (
        <p className="flex items-center gap-1 text-sm">You rated this delivery {[...Array(t.rating)].map((_, i) => <Star key={i} className="h-4 w-4 fill-sun-400 text-sun-500" aria-hidden="true" />)}{t.ratingComment && <span className="text-earth-500"> · “{t.ratingComment}”</span>}</p>
      )}
    </div>
  );
}
