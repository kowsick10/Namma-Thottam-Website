import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BarChart3, Bike, Boxes, Warehouse, CreditCard, Image, LayoutDashboard, ListTree, LogOut, Menu, Package, ShoppingBag, Store, TicketPercent, Truck, Users, X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const NAV = [
  ['/admin', 'Dashboard', LayoutDashboard, true],
  ['/admin/orders', 'Orders', ShoppingBag],
  ['/admin/products', 'Products', Package],
  ['/admin/categories', 'Categories', ListTree],
  ['/admin/inventory', 'Inventory', Boxes],
  ['/admin/customers', 'Customers', Users],
  ['/admin/delivery', 'Delivery', Truck],
  ['/admin/stores', 'Dark stores', Warehouse],
  ['/admin/staff', 'Staff & partners', Bike],
  ['/admin/coupons', 'Coupons', TicketPercent],
  ['/admin/payments', 'Payments', CreditCard],
  ['/admin/banners', 'Banners', Image],
  ['/admin/reports', 'Reports', BarChart3],
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const sidebar = (
    <div className="flex h-full flex-col">
      <Link to="/admin" className="flex items-center gap-3 px-4 py-5">
        <img src="/logo.png" alt="" className="h-11 w-11 rounded-full bg-white object-contain" />
        <div className="leading-tight">
          <p className="font-extrabold text-white">Namma Thottam</p>
          <p className="text-xs text-leaf-200">Admin console</p>
        </div>
      </Link>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3">
        {NAV.map(([to, label, Icon, end]) => (
          <NavLink key={to} to={to} end={end} onClick={() => setOpen(false)}
            className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${isActive ? 'bg-white text-leaf-800' : 'text-leaf-50 hover:bg-white/10'}`}>
            <Icon className="h-4 w-4" /> {label}
          </NavLink>
        ))}
      </nav>
      <div className="space-y-1 border-t border-white/10 p-3">
        <Link to="/" className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-leaf-50 hover:bg-white/10"><Store className="h-4 w-4" /> View store</Link>
        <button onClick={() => { logout(); navigate('/admin/login'); }}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-leaf-50 hover:bg-white/10"><LogOut className="h-4 w-4" /> Logout</button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-earth-50/60">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 bg-leaf-800 lg:block">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64 bg-leaf-800">
            <button className="absolute right-3 top-5 text-white" onClick={() => setOpen(false)} aria-label="Close menu"><X className="h-5 w-5" /></button>
            {sidebar}
          </aside>
        </div>
      )}
      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-earth-100 bg-white px-4">
          <button className="lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu className="h-5 w-5" /></button>
          <p className="text-sm text-earth-500">Vanakkam, <b className="text-earth-800">{user?.fullName}</b></p>
        </header>
        <main className="p-4 sm:p-6"><Outlet /></main>
      </div>
    </div>
  );
}

export function AdminPageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold">{title}</h1>
        {subtitle && <p className="text-sm text-earth-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
