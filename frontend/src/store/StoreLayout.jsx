import { createContext, useCallback, useContext, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BarChart3, Boxes, ClipboardList, LayoutDashboard, LogOut, Menu, Settings, ShieldAlert, Truck, Warehouse, X,
} from 'lucide-react';
import { storeApi } from '../api/services';
import { useAuth } from '../context/AuthContext';
import { usePolling } from '../hooks/usePolling';

const NAV = [
  ['/store', 'Dashboard', LayoutDashboard, true],
  ['/store/orders', 'Orders', ClipboardList],
  ['/store/stock', 'Stock & expiry', Boxes],
  ['/store/purchasing', 'Purchasing', Warehouse],
  ['/store/partners', 'Partners & staff', Truck],
  ['/store/reports', 'Reports', BarChart3],
  ['/store/settings', 'Store settings', Settings],
];

const StoreContext = createContext(null);
export const useStore = () => useContext(StoreContext);

export default function StoreLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [store, setStore] = useState(null);
  const [openSos, setOpenSos] = useState(0);

  const refreshStore = useCallback(() => {
    storeApi.me().then(setStore).catch(() => {});
    storeApi.sos().then((list) => setOpenSos(list.filter((s) => !s.resolved).length)).catch(() => {});
  }, []);
  usePolling(refreshStore, 30000);

  const sidebar = (
    <div className="flex h-full flex-col">
      <Link to="/store" className="flex items-center gap-3 px-4 py-5">
        <img src="/logo.png" alt="" className="h-11 w-11 rounded-full bg-white object-contain" />
        <div className="leading-tight">
          <p className="font-extrabold text-white">Namma Thottam</p>
          <p className="text-xs text-earth-200">{store ? store.name : 'Store dashboard'}</p>
        </div>
      </Link>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3" aria-label="Store">
        {NAV.map(([to, label, Icon, end]) => (
          <NavLink key={to} to={to} end={end} onClick={() => setOpen(false)}
            className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${isActive ? 'bg-white text-earth-800' : 'text-earth-50 hover:bg-white/10'}`}>
            <Icon className="h-4 w-4" aria-hidden="true" /> {label}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-white/10 p-3">
        <button onClick={() => { logout(); navigate('/store/login'); }}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-earth-50 hover:bg-white/10"><LogOut className="h-4 w-4" /> Logout</button>
      </div>
    </div>
  );

  return (
    <StoreContext.Provider value={{ store, setStore, refreshStore }}>
      <div className="min-h-screen bg-earth-50/60">
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 bg-earth-800 lg:block">{sidebar}</aside>
        {open && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
            <aside className="absolute inset-y-0 left-0 w-64 bg-earth-800">
              <button className="absolute right-3 top-5 text-white" onClick={() => setOpen(false)} aria-label="Close menu"><X className="h-5 w-5" /></button>
              {sidebar}
            </aside>
          </div>
        )}
        <div className="lg:pl-60">
          <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-earth-100 bg-white px-4">
            <button className="lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu className="h-5 w-5" /></button>
            <p className="min-w-0 flex-1 truncate text-sm text-earth-500">Vanakkam, <b className="text-earth-800">{user?.fullName}</b></p>
            {openSos > 0 && (
              <Link to="/store/partners" className="chip animate-pulse bg-red-600 text-white"><ShieldAlert className="h-3.5 w-3.5" /> {openSos} SOS</Link>
            )}
            {store && (
              <Link to="/store/settings" className={`chip ${store.acceptingOrders ? 'bg-leaf-100 text-leaf-800' : 'bg-red-100 text-red-700'}`}>
                <span className={`h-2 w-2 rounded-full ${store.acceptingOrders ? 'bg-leaf-500' : 'bg-red-500'}`} />
                {store.acceptingOrders ? 'Taking orders' : 'Paused'}
              </Link>
            )}
          </header>
          <main className="p-4 sm:p-6"><Outlet /></main>
        </div>
      </div>
    </StoreContext.Provider>
  );
}
