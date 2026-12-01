import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AlertTriangle, Bike, CalendarClock, ClipboardList, IndianRupee, PackageCheck, ShieldAlert, Truck } from 'lucide-react';
import { storeApi } from '../api/services';
import { errorMessage } from '../api/client';
import { AdminPageHeader } from '../admin/AdminLayout';
import { PageLoader } from '../components/ui';
import { usePolling } from '../hooks/usePolling';
import { money } from '../utils/format';
import OrderWorkbench from './OrderWorkbench';
import { QueueBoard, useQueue } from './StoreOrders';

function Stat({ icon: Icon, label, value, tone = 'bg-leaf-50 text-leaf-700', to }) {
  const body = (
    <div className="card flex items-center gap-3 p-4">
      <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${tone}`}><Icon className="h-5 w-5" aria-hidden="true" /></span>
      <div><p className="text-2xl font-extrabold leading-none">{value}</p><p className="mt-1 text-xs text-earth-500">{label}</p></div>
    </div>
  );
  return to ? <Link to={to} className="block transition hover:-translate-y-0.5">{body}</Link> : body;
}

export default function StoreDashboard() {
  const [dash, setDash] = useState(null);
  const [openId, setOpenId] = useState(null);
  const loadDash = useCallback(() => storeApi.dashboard().then(setDash).catch((e) => toast.error(errorMessage(e))), []);
  usePolling(loadDash, 30000);
  const [orders, reloadQueue] = useQueue(loadDash);

  if (!dash) return <PageLoader label="Opening your store..." />;
  const refresh = () => { reloadQueue(); loadDash(); };

  return (
    <div className="space-y-5">
      <AdminPageHeader title={dash.store.name} subtitle={`${dash.store.code} · ${dash.store.zoneCount} delivery PIN codes · ${dash.store.opensAt.slice(0, 5)}-${dash.store.closesAt.slice(0, 5)}`} />

      {!dash.store.acceptingOrders && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-red-50 p-4 text-sm text-red-800">
          <AlertTriangle className="h-5 w-5" aria-hidden="true" /> The store is paused - customers cannot place new orders.
          <Link to="/store/settings" className="btn-danger ml-auto px-3 py-1.5">Resume orders</Link>
        </div>
      )}
      {dash.openSosAlerts > 0 && (
        <Link to="/store/partners" className="flex items-center gap-3 rounded-2xl bg-red-600 p-4 text-sm font-semibold text-white">
          <ShieldAlert className="h-5 w-5" aria-hidden="true" /> {dash.openSosAlerts} delivery partner SOS alert{dash.openSosAlerts > 1 ? 's' : ''} - check now
        </Link>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={ClipboardList} label="New orders" value={dash.newOrders} tone="bg-sky-50 text-sky-700" to="/store/orders" />
        <Stat icon={PackageCheck} label="Picking now" value={dash.picking} tone="bg-amber-50 text-amber-700" to="/store/orders" />
        <Stat icon={Truck} label="Ready for pickup" value={dash.awaitingPickup} tone="bg-orange-50 text-orange-700" to="/store/orders" />
        <Stat icon={Bike} label="Out for delivery" value={dash.outForDelivery} to="/store/orders" />
        <Stat icon={IndianRupee} label="Collected today" value={money(dash.salesToday)} />
        <Stat icon={PackageCheck} label={`Delivered today · ${dash.cancelledToday} cancelled`} value={dash.deliveredToday} />
        <Stat icon={AlertTriangle} label="Low stock products" value={dash.lowStockCount} tone="bg-red-50 text-red-700" to="/store/stock?lowOnly=true" />
        <Stat icon={CalendarClock} label="Batches expiring in 3 days" value={dash.expiringSoonCount} tone="bg-purple-50 text-purple-700" to="/store/stock?tab=expiry" />
      </div>
      <p className="text-sm text-earth-500"><b className="text-earth-800">{dash.partnersOnline}</b> delivery partner{dash.partnersOnline === 1 ? '' : 's'} online. <Link className="font-semibold text-leaf-700" to="/store/partners">Manage partners</Link></p>

      {orders && <QueueBoard orders={orders} onOpen={setOpenId} />}
      {openId && <OrderWorkbench orderId={openId} onClose={() => setOpenId(null)} onChanged={refresh} />}
    </div>
  );
}
