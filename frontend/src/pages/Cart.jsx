import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AlertTriangle, MapPin, Tag, Trash2, X } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useLocationCtx } from '../context/LocationContext';
import ProductImage from '../components/ProductImage';
import QuantityControl from '../components/QuantityControl';
import BillSummary from '../components/BillSummary';
import { EmptyState, PageLoader, Spinner } from '../components/ui';
import { errorMessage } from '../api/client';
import { money } from '../utils/format';

export default function Cart() {
  const { cart, loading, remove, applyCoupon, removeCoupon } = useCart();
  const { user } = useAuth();
  const { location, openPicker } = useLocationCtx();
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [couponBusy, setCouponBusy] = useState(false);

  if (!cart && loading) return <PageLoader label="Loading your cart..." />;

  if (!cart || cart.items.length === 0) {
    return (
      <div className="container-nt py-10">
        <EmptyState icon="🧺" title="Your cart is empty" message="Fill it with farm-fresh vegetables, coconuts, oils and more."
          action={<Link to="/products" className="btn-primary">Start shopping</Link>} />
      </div>
    );
  }

  const apply = async (e) => {
    e.preventDefault();
    if (!code.trim()) return;
    setCouponBusy(true);
    try {
      const updated = await applyCoupon(code.trim());
      toast.success(updated.couponMessage || 'Coupon applied');
      setCode('');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setCouponBusy(false);
    }
  };

  const proceed = () => {
    if (!user) {
      toast('Please login to place your order', { icon: '🔐' });
      navigate('/login', { state: { from: '/checkout' } });
      return;
    }
    navigate('/checkout');
  };

  const hasUnavailable = cart.items.some((i) => i.available === false);

  return (
    <div className="container-nt py-5">
      <h1 className="text-2xl font-extrabold">My cart <span className="text-base font-medium text-earth-400">({cart.itemCount} items)</span></h1>

      <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          <button onClick={openPicker} className="card flex w-full items-center gap-3 p-4 text-left">
            <MapPin className="h-5 w-5 shrink-0 text-leaf-700" />
            <div className="flex-1 text-sm">
              {location?.serviceable ? (
                <>
                  <p className="font-bold">{location.sameDayAvailable ? '⚡ Same-day delivery available' : 'Next-day delivery'}</p>
                  <p className="text-earth-500">{location.areaName} - {location.pincode}</p>
                </>
              ) : (
                <p className="font-semibold">Select your delivery PIN code to see delivery charges</p>
              )}
            </div>
            <span className="text-sm font-semibold text-leaf-700">Change</span>
          </button>

          {cart.deliveryMessage && (
            <div className="rounded-2xl bg-sun-400/15 px-4 py-2.5 text-sm font-semibold text-earth-700">🚚 {cart.deliveryMessage}</div>
          )}

          {cart.issues?.length > 0 && (
            <div className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">
              {cart.issues.map((issue) => (
                <p key={issue} className="flex gap-2"><AlertTriangle className="h-4 w-4 shrink-0" /> {issue}</p>
              ))}
            </div>
          )}

          <div className="card divide-y divide-earth-100">
            {cart.items.map((item) => (
              <div key={item.productId} className="flex gap-3 p-4">
                <Link to={`/product/${item.slug}`} className="h-20 w-20 shrink-0 overflow-hidden rounded-xl">
                  <ProductImage src={item.imageUrl} name={item.name} categoryIcon={item.categoryIcon} emojiSize="text-3xl" />
                </Link>
                <div className="min-w-0 flex-1">
                  <Link to={`/product/${item.slug}`} className="line-clamp-2 text-sm font-semibold hover:text-leaf-700">{item.name}</Link>
                  <p className="text-xs text-earth-400">{item.unitLabel}</p>
                  {item.available === false && <p className="mt-1 text-xs font-semibold text-red-600">Not available in this quantity</p>}
                  <div className="mt-1 flex items-center gap-2 text-sm">
                    <b>{money(item.sellingPrice)}</b>
                    {Number(item.price) > Number(item.sellingPrice) && <span className="text-xs text-earth-400 line-through">{money(item.price)}</span>}
                  </div>
                </div>
                <div className="flex flex-col items-end justify-between gap-2">
                  <QuantityControl product={{ ...item, id: item.productId }} />
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-bold">{money(item.lineTotal)}</span>
                    <button onClick={() => remove({ ...item, id: item.productId })} className="text-earth-400 hover:text-red-600" aria-label={`Remove ${item.name}`}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-40 lg:self-start">
          <div className="card p-4">
            <p className="mb-2 flex items-center gap-2 font-bold"><Tag className="h-4 w-4 text-leaf-700" /> Coupons & offers</p>
            {!user ? (
              <p className="text-sm text-earth-500"><Link to="/login" state={{ from: '/cart' }} className="font-semibold text-leaf-700">Login</Link> to apply coupon codes.</p>
            ) : cart.couponCode ? (
              <div className="flex items-start justify-between gap-2 rounded-xl bg-leaf-50 p-3">
                <div className="text-sm">
                  <p className="font-bold text-leaf-800">{cart.couponCode} applied</p>
                  <p className="text-xs text-leaf-700">{cart.couponMessage}</p>
                </div>
                <button onClick={() => removeCoupon().catch((e) => toast.error(errorMessage(e)))} className="text-earth-500 hover:text-red-600" aria-label="Remove coupon">
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <form onSubmit={apply} className="flex gap-2">
                <input className="input uppercase" placeholder="Enter coupon code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
                <button className="btn-outline" disabled={couponBusy}>{couponBusy ? <Spinner className="h-4 w-4" /> : 'Apply'}</button>
              </form>
            )}
          </div>

          <div className="card p-4">
            <p className="mb-2 font-bold">Bill details</p>
            <BillSummary cart={cart} />
            <button className="btn-primary mt-4 w-full py-3 text-base" onClick={proceed} disabled={hasUnavailable}>
              {user ? 'Proceed to checkout' : 'Login to checkout'}
            </button>
            {hasUnavailable && <p className="mt-2 text-center text-xs text-red-600">Remove unavailable items to continue</p>}
          </div>
        </aside>
      </div>
    </div>
  );
}
