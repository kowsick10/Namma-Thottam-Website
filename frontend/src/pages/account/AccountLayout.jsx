import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { CreditCard, LogOut, MapPin, Package, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const LINKS = [
  ['/account/profile', 'My profile', User],
  ['/account/orders', 'My orders', Package],
  ['/account/addresses', 'Saved addresses', MapPin],
  ['/account/payments', 'Payment history', CreditCard],
];

export default function AccountLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="container-nt py-5">
      <div className="grid gap-6 md:grid-cols-[240px_1fr]">
        <aside className="card h-fit p-3">
          <div className="mb-2 flex items-center gap-3 border-b border-earth-100 px-2 pb-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-leaf-600 font-bold text-white">
              {user?.fullName?.[0]?.toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">{user?.fullName}</p>
              <p className="truncate text-xs text-earth-400">{user?.phone}</p>
            </div>
          </div>
          <nav className="no-scrollbar flex gap-1 overflow-x-auto md:flex-col">
            {LINKS.map(([to, label, Icon]) => (
              <NavLink key={to} to={to}
                className={({ isActive }) => `flex items-center gap-2 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-medium ${isActive ? 'bg-leaf-50 text-leaf-700' : 'text-earth-600 hover:bg-earth-50'}`}>
                <Icon className="h-4 w-4" /> {label}
              </NavLink>
            ))}
            <button onClick={() => { logout(); navigate('/'); }}
              className="flex items-center gap-2 whitespace-nowrap rounded-xl px-3 py-2 text-left text-sm font-medium text-red-600 hover:bg-red-50">
              <LogOut className="h-4 w-4" /> Logout
            </button>
          </nav>
        </aside>
        <section className="min-w-0"><Outlet /></section>
      </div>
    </div>
  );
}
