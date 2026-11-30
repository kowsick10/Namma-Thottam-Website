import { Check, X } from 'lucide-react';
import { formatDateTime, statusLabel } from '../utils/format';

const FLOW = ['PLACED', 'CONFIRMED', 'PACKED', 'OUT_FOR_DELIVERY', 'DELIVERED'];
const ICONS = { PLACED: '📝', CONFIRMED: '✅', PACKED: '📦', OUT_FOR_DELIVERY: '🛵', DELIVERED: '🏡' };

/** Visual order tracker built from the order's status history. */
export default function OrderTimeline({ order }) {
  const history = order.history || [];
  const cancelled = order.status === 'CANCELLED';
  const reachedIndex = FLOW.indexOf(order.status);
  const historyFor = (status) => history.filter((h) => h.status === status).at(-1);

  if (cancelled) {
    return (
      <div>
        <div className="flex items-start gap-3 rounded-2xl bg-red-50 p-4 text-sm text-red-700">
          <X className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-bold">Order cancelled</p>
            <p>{order.cancelReason}</p>
          </div>
        </div>
        <ol className="mt-4 space-y-2 text-sm">
          {history.map((h, i) => (
            <li key={i} className="flex gap-2 text-earth-600">
              <span className="w-32 shrink-0 text-xs text-earth-400">{formatDateTime(h.changedAt)}</span>
              <span><b>{statusLabel(h.status)}</b> - {h.note}</span>
            </li>
          ))}
        </ol>
      </div>
    );
  }

  return (
    <ol className="relative">
      {FLOW.map((status, i) => {
        const done = i <= reachedIndex;
        const entry = historyFor(status);
        return (
          <li key={status} className="relative flex gap-4 pb-6 last:pb-0">
            {i < FLOW.length - 1 && (
              <span className={`absolute left-[17px] top-9 h-[calc(100%-2.25rem)] w-0.5 ${i < reachedIndex ? 'bg-leaf-500' : 'bg-earth-200'}`} />
            )}
            <span className={`relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-base ${done ? 'bg-leaf-600 text-white' : 'bg-earth-100'}`}>
              {done ? (i === reachedIndex ? ICONS[status] : <Check className="h-4 w-4" />) : <span className="opacity-50">{ICONS[status]}</span>}
            </span>
            <div className="pt-1.5">
              <p className={`text-sm font-bold ${done ? 'text-earth-900' : 'text-earth-400'}`}>{statusLabel(status)}</p>
              {entry && (
                <p className="text-xs text-earth-500">
                  {entry.note} · {formatDateTime(entry.changedAt)}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
