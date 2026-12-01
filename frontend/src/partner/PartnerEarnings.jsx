import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { partnerApi } from '../api/services';
import { errorMessage } from '../api/client';
import { Field, PageLoader, Spinner } from '../components/ui';
import { formatDateTime, money } from '../utils/format';

const PAYOUT_TONE = { REQUESTED: 'bg-amber-100 text-amber-800', PAID: 'bg-leaf-100 text-leaf-800', REJECTED: 'bg-red-100 text-red-700' };

export default function PartnerEarnings() {
  const [e, setE] = useState(null);
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => partnerApi.earnings().then(setE).catch((err) => toast.error(errorMessage(err))), []);
  useEffect(() => { load(); }, [load]);

  const withdraw = async (ev) => {
    ev.preventDefault();
    setBusy(true);
    try {
      const p = await partnerApi.requestPayout(Number(amount));
      toast.success(`Withdrawal of ${money(p.amount)} requested`);
      setAmount('');
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (!e) return <PageLoader />;
  const max = Math.max(1, ...e.last7Days.map((d) => Number(d.total)));
  const toTarget = Math.max(0, e.incentiveTarget - e.deliveriesToday);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="card p-4"><p className="label">Today</p><p className="text-2xl font-extrabold">{money(e.today)}</p><p className="text-xs text-earth-500">{e.deliveriesToday} deliveries</p></div>
        <div className="card p-4"><p className="label">This week</p><p className="text-2xl font-extrabold">{money(e.thisWeek)}</p><p className="text-xs text-earth-500">since Monday</p></div>
      </div>

      {e.incentiveTarget > 0 && (
        <div className="card p-4">
          <p className="text-sm font-semibold">Daily bonus: {money(e.incentiveBonus)} at {e.incentiveTarget} deliveries</p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-earth-100" role="progressbar" aria-valuemin={0} aria-valuemax={e.incentiveTarget} aria-valuenow={Math.min(e.deliveriesToday, e.incentiveTarget)}>
            <div className="h-full bg-leaf-500" style={{ width: `${Math.min(100, (100 * e.deliveriesToday) / e.incentiveTarget)}%` }} />
          </div>
          <p className="mt-1 text-xs text-earth-500">{toTarget === 0 ? 'Bonus earned today 🎉' : `${toTarget} more to earn today's bonus. No rush - it is the number of deliveries, not speed.`}</p>
        </div>
      )}

      <div className="card p-4">
        <p className="mb-3 font-bold">Last 7 days</p>
        <div className="flex h-32 items-end gap-2" aria-hidden="true">
          {e.last7Days.map((d) => (
            <div key={d.date} className="flex flex-1 flex-col items-center gap-1">
              <div className="w-full rounded-t-md bg-leaf-500" style={{ height: `${(100 * Number(d.total)) / max}%`, minHeight: Number(d.total) ? 4 : 0 }} />
              <span className="text-[10px] text-earth-500">{new Date(d.date).toLocaleDateString('en-IN', { weekday: 'short' })}</span>
            </div>
          ))}
        </div>
        <table className="table-nt mt-3">
          <thead><tr><th>Day</th><th>Deliveries</th><th>Pay</th><th>Bonus</th><th className="text-right">Total</th></tr></thead>
          <tbody>
            {[...e.last7Days].reverse().map((d) => (
              <tr key={d.date}><td className="whitespace-nowrap">{new Date(d.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</td><td>{d.deliveries}</td><td>{money(d.basePay)}</td><td>{money(d.incentive)}</td><td className="text-right font-semibold">{money(d.total)}</td></tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-xs text-earth-400">{money(e.basePay)} per completed delivery.</p>
      </div>

      <div className="card space-y-3 p-4">
        <div className="flex items-baseline justify-between"><p className="font-bold">Available to withdraw</p><p className="text-2xl font-extrabold text-leaf-700">{money(e.availableBalance)}</p></div>
        <p className="text-xs text-earth-500">Lifetime {money(e.lifetime)} (bonuses {money(e.lifetimeIncentives)}) · paid out {money(e.paidOut)} · pending {money(e.pendingPayout)}</p>
        {Number(e.cashInHand) > 0 && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Hand over <b>{money(e.cashInHand)}</b> of collected cash at the store before withdrawing.</p>}
        <form onSubmit={withdraw} className="flex items-end gap-2">
          <div className="flex-1"><Field label={`Amount (min ${money(e.minPayout)})`}><input className="input" type="number" min={e.minPayout} max={e.availableBalance} step="1" required value={amount} onChange={(ev) => setAmount(ev.target.value)} /></Field></div>
          <button className="btn-primary" disabled={busy || Number(e.availableBalance) < Number(e.minPayout)}>{busy && <Spinner className="h-4 w-4 text-white" />} Withdraw</button>
        </form>
        <p className="text-xs text-earth-400">Paid by bank transfer to your verified account, usually within 2 working days.</p>
      </div>

      <div className="card p-4">
        <p className="mb-2 font-bold">Withdrawals</p>
        {!e.payouts.length ? <p className="text-sm text-earth-400">No withdrawals yet.</p> : (
          <ul className="divide-y divide-earth-100 text-sm">
            {e.payouts.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-2 py-2">
                <div><p className="font-semibold">{money(p.amount)}</p><p className="text-xs text-earth-400">{formatDateTime(p.requestedAt)}{p.reference && ` · UTR ${p.reference}`}{p.note && ` · ${p.note}`}</p></div>
                <span className={`chip ${PAYOUT_TONE[p.status]}`}>{p.status.toLowerCase()}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
