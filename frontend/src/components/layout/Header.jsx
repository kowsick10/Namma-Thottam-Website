import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { ChevronDown, LayoutDashboard, LogOut, MapPin, Package, ShoppingCart, User, Zap } from 'lucide-react';
import SearchBar from './SearchBar';
import LocationModal from './LocationModal';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useLocationCtx } from '../../context/LocationContext';
import { money } from '../../utils/format';
import { catalogApi } from '../../api/services';

function AccountMenu() {
  const { user, isAdmin, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const onClick = (e) => !ref.current?.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  if (!user) {
    return (
      <Link to="/login" className="btn-ghost px-3 text-sm">
        <User className="h-5 w-5" />
        <span className="hidden sm:inline">Login</span>
      </Link>
    );
  }

  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} className="btn-ghost px-3">
        <User className="h-5 w-5" />
        <span className="hidden max-w-24 truncate sm:inline">{user.fullName.split(' ')[0]}</span>
        <ChevronDown className="hidden h-4 w-4 sm:block" />
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-40 w-56 overflow-hidden rounded-2xl border border-earth-100 bg-white py-1 shadow-xl" onClick={() => setOpen(false)}>
          <div className="border-b border-earth-100 px-4 py-2.5">
            <p className="truncate text-sm font-bold">{user.fullName}</p>
            <p className="truncate text-xs text-earth-400">{user.email}</p>
          </div>
          {isAdmin && (
            <Link to="/admin" className="flex items-center gap-2 px-4 py-2 text-sm hover:bg-earth-50">
              <LayoutDashboard className="h-4 w-4" /> Admin dashboard
            </Link>
          )}
          <Link to="/account/orders" className="flex items-center gap-2 px-4 py-2 text-sm hover:bg-earth-50">
            <Package className="h-4 w-4" /> My orders
          </Link>
          <Link to="/account/profile" className="flex items-center gap-2 px-4 py-2 text-sm hover:bg-earth-50">
            <User className="h-4 w-4" /> My account
          </Link>
          <button
            onClick={() => {
              logout();
              navigate('/');
            }}
            className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50"
          >
            <LogOut className="h-4 w-4" /> Logout
          </button>
        </div>
      )}
    </div>
  );
}

function CategoryStrip() {
  const [categories, setCategories] = useState([]);
  useEffect(() => {
    catalogApi.categories().then(setCategories).catch(() => {});
  }, []);
  if (!categories.length) return null;
  return (
    <nav className="border-t border-earth-100 bg-white">
      <div className="container-nt no-scrollbar flex gap-1 overflow-x-auto py-1.5">
        <NavLink to="/products" end className={({ isActive }) => `whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium ${isActive ? 'bg-leaf-50 text-leaf-700' : 'text-earth-600 hover:bg-earth-50'}`}>
          All products
        </NavLink>
        {categories.map((c) => (
          <NavLink
            key={c.id}
            to={`/category/${c.slug}`}
            className={({ isActive }) => `whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium ${isActive ? 'bg-leaf-50 text-leaf-700' : 'text-earth-600 hover:bg-earth-50'}`}
          >
            <span className="mr-1">{c.icon}</span>
            {c.name}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

export default function Header() {
  const { location, openPicker } = useLocationCtx();
  const { cart, count } = useCart();

  // First-time visitors are asked for their PIN code, quick-commerce style.
  useEffect(() => {
    if (!location) {
      const t = setTimeout(openPicker, 800);
      return () => clearTimeout(t);
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <header className="sticky top-0 z-30 bg-white/95 shadow-sm backdrop-blur">
      <div className="container-nt flex h-16 items-center gap-2 sm:gap-4 md:h-[72px]">
        <Link to="/" className="flex shrink-0 items-center gap-2" aria-label="Namma Thottam home">
          <img src="/logo.png" alt="Namma Thottam" className="h-11 w-11 rounded-full object-contain md:h-14 md:w-14" />
          <div className="hidden leading-tight lg:block">
            <p className="text-lg font-extrabold text-leaf-700">Namma <span className="text-earth-600">Thottam</span></p>
            <p className="text-[11px] italic text-leaf-600">Go Natural... Live Healthy...</p>
          </div>
        </Link>

        <button onClick={openPicker} className="flex min-w-0 max-w-[48%] flex-col items-start border-l border-earth-100 pl-2 text-left sm:max-w-56 sm:pl-4">
          <span className="flex items-center gap-1 text-[13px] font-extrabold text-earth-900 sm:text-sm">
            {location?.serviceable ? (
              location.sameDayAvailable ? (
                <><Zap className="h-3.5 w-3.5 fill-sun-400 text-sun-500" /> Same-day delivery</>
              ) : (
                'Next-day delivery'
              )
            ) : (
              'Select location'
            )}
          </span>
          <span className="flex w-full items-center gap-0.5 truncate text-xs text-earth-500">
            <MapPin className="h-3 w-3 shrink-0" />
            <span className="truncate">{location?.serviceable ? `${location.areaName} - ${location.pincode}` : 'Enter your PIN code'}</span>
            <ChevronDown className="h-3 w-3 shrink-0" />
          </span>
        </button>

        <SearchBar className="hidden flex-1 md:block" />

        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <AccountMenu />
          <Link to="/cart" className="relative flex h-11 items-center gap-2 rounded-xl bg-leaf-600 px-3 text-white shadow-sm hover:bg-leaf-700" aria-label="Cart">
            <ShoppingCart className="h-5 w-5" />
            {count > 0 ? (
              <span className="hidden text-left text-xs font-bold leading-tight sm:block">
                {count} item{count > 1 ? 's' : ''}
                <br />
                {money(cart?.subtotal)}
              </span>
            ) : (
              <span className="hidden text-sm font-bold sm:block">My Cart</span>
            )}
            {count > 0 && (
              <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-sun-500 px-1 text-[11px] font-bold text-earth-900 sm:hidden">
                {count}
              </span>
            )}
          </Link>
        </div>
      </div>
      <div className="container-nt pb-2 md:hidden">
        <SearchBar />
      </div>
      <CategoryStrip />
      <LocationModal />
    </header>
  );
}
