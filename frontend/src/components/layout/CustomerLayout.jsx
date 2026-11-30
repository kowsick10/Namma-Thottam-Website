import { useEffect } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { ShoppingBag } from 'lucide-react';
import Header from './Header';
import Footer from './Footer';
import { useCart } from '../../context/CartContext';
import { money } from '../../utils/format';

/** Floating "View cart" bar on mobile, like quick-commerce apps. */
function MobileCartBar() {
  const { count, cart } = useCart();
  const { pathname } = useLocation();
  if (!count || ['/cart', '/checkout'].includes(pathname)) return null;
  return (
    <Link
      to="/cart"
      className="fixed inset-x-3 bottom-3 z-30 flex items-center justify-between rounded-2xl bg-leaf-600 px-4 py-3 text-white shadow-xl md:hidden"
    >
      <span className="flex items-center gap-2 text-sm font-bold">
        <ShoppingBag className="h-5 w-5" /> {count} item{count > 1 ? 's' : ''} · {money(cart?.subtotal)}
      </span>
      <span className="text-sm font-bold">View cart →</span>
    </Link>
  );
}

export default function CustomerLayout() {
  const { pathname } = useLocation();
  // Block body on purpose: newer browsers return a Promise from scrollTo(), and an effect must never return one.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1 pb-20 md:pb-0">
        <Outlet />
      </main>
      <Footer />
      <MobileCartBar />
    </div>
  );
}
