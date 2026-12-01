import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Star } from 'lucide-react';
import { partnerApi } from '../api/services';
import { errorMessage } from '../api/client';
import { EmptyState, PageLoader, Pagination } from '../components/ui';
import { formatDateTime, money } from '../utils/format';

const LABEL = { DELIVERED: ['Delivered', 'bg-leaf-100 text-leaf-800'], REJECTED: ['Declined', 'bg-earth-100 text-earth-600'], EXPIRED: ['Missed (no penalty)', 'bg-earth-100 text-earth-600'], CANCELLED: ['Cancelled', 'bg-red-100 text-red-700'] };

export default function PartnerHistory() {
  const [page, setPage] = useState(0);
  const [result, setResult] = useState(null);
  useEffect(() => { partnerApi.history(page).then(setResult).catch((e) => toast.error(errorMessage(e))); }, [page]);

  if (!result) return <PageLoader />;
  if (!result.content.length) return <EmptyState icon="🛵" title="No deliveries yet" message="Completed deliveries appear here." />;
  return (
    <div>
      <ul className="space-y-2">
        {result.content.map((h) => {
          const [label, tone] = LABEL[h.status] || [h.status, 'bg-earth-100'];
          return (
            <li key={h.assignmentId} className="card p-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-semibold">#{h.orderNumber.slice(-6)}</span>
                <span className={`chip ${tone}`}>{label}</span>
              </div>
              <p className="mt-1 text-earth-500">{h.area} · {formatDateTime(h.deliveredAt || h.offeredAt)}</p>
              {h.status === 'DELIVERED' && (
                <div className="mt-1 flex flex-wrap items-center gap-3">
                  <b className="text-leaf-700">{money(h.earning)}</b>
                  {Number(h.cashCollected) > 0 && <span className={h.cashSettled ? 'text-earth-400' : 'text-amber-700'}>Cash {money(h.cashCollected)} {h.cashSettled ? '(settled)' : '(with you)'}</span>}
                  {h.rating && <span className="inline-flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-sun-400 text-sun-500" aria-hidden="true" />{h.rating}{h.ratingComment && ` · "${h.ratingComment}"`}</span>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <Pagination page={result.page} totalPages={result.totalPages} onChange={setPage} />
    </div>
  );
}
