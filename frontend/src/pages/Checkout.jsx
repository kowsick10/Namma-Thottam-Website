import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AlertTriangle, Banknote, CalendarClock, CheckCircle2, CreditCard, MapPin, Plus, Zap } from 'lucide-react';
import { cartApi, deliveryApi, orderApi, userApi } from '../api/services';
import { errorMessage } from '../api/client';
import { useCart } from '../context/CartContext';
import { useRazorpay } from '../hooks/useRazorpay';
import AddressForm from '../components/AddressForm';
import BillSummary from '../components/BillSummary';
import ProductImage from '../components/ProductImage';
import { Modal, PageLoader, Spinner } from '../components/ui';
import { formatDate, money } from '../utils/format';

function Step({ n, title, icon: Icon, children, done }) {
  return (
    <section className="card p-4 sm:p-5">
      <h2 className="mb-3 flex items-center gap-2 font-bold">
        <span className={`flex h-7 w-7 items-center justify-center rounded-full text-sm ${done ? 'bg-leaf-600 text-white' : 'bg-earth-100 text-earth-600'}`}>
          {done ? <CheckCircle2 className="h-4 w-4" /> : n}
        </span>
        <Icon className="h-4 w-4 text-leaf-700" /> {title}
      </h2>
      {children}
    </section>
  );
}

export default function Checkout() {
  const navigate = useNavigate();
  const { cart: contextCart, resetAfterOrder, refresh } = useCart();
  const payWithRazorpay = useRazorpay();

  const [addresses, setAddresses] = useState(null);
  const [addressId, setAddressId] = useState(null);
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [priced, setPriced] = useState(null);
  const [options, setOptions] = useState(null);
  const [dayIndex, setDayIndex] = useState(0);
  const [slotId, setSlotId] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('RAZORPAY');
  const [notes, setNotes] = useState('');
  const [placing, setPlacing] = useState(false);

  const address = useMemo(() => addresses?.find((a) => a.id === addressId), [addresses, addressId]);

  useEffect(() => {
    userApi
      .addresses()
      .then((list) => {
        setAddresses(list);
        setAddressId((list.find((a) => a.defaultAddress) || list[0])?.id ?? null);
        if (!list.length) setShowAddressForm(true);
      })
      .catch((e) => toast.error(errorMessage(e)));
  }, []);

  // Re-price the cart and fetch delivery slots whenever the delivery address (PIN code) changes.
  const loadForAddress = useCallback(async (pincode) => {
    setPriced(null);
    setOptions(null);
    setSlotId(null);
    try {
      const [c, o] = await Promise.all([cartApi.get(pincode), deliveryApi.slots(pincode)]);
      setPriced(c);
      setOptions(o);
      const firstDay = o.days.findIndex((d) => d.slots.some((s) => s.available));
      const di = firstDay === -1 ? 0 : firstDay;
      setDayIndex(di);
      setSlotId(o.days[di]?.slots.find((s) => s.available)?.slotId ?? null);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }, []);

  useEffect(() => {
    if (address) loadForAddress(address.pincode);
  }, [address, loadForAddress]);

  if (contextCart && contextCart.items.length === 0 && !placing) return <Navigate to="/cart" replace />;
  if (addresses === null) return <PageLoader label="Preparing checkout..." />;

  const day = options?.days?.[dayIndex];
  const canPlace = priced?.checkoutAllowed && address && slotId && day && !placing;

  const saveAddress = async (form) => {
    const created = await userApi.addAddress(form);
    const list = await userApi.addresses();
    setAddresses(list);
    setAddressId(created.id);
    setShowAddressForm(false);
    toast.success('Address saved');
  };

  const placeOrder = async () => {
    if (!canPlace) return;
    setPlacing(true);
    let order;
    try {
      order = await orderApi.place({ addressId, paymentMethod, deliveryDate: day.date, slotId, notes: notes.trim() || undefined });
    } catch (e) {
      toast.error(errorMessage(e, 'Could not place your order'));
      setPlacing(false);
      loadForAddress(address.pincode);
      return;
    }
    resetAfterOrder();

    if (paymentMethod === 'COD') {
      navigate(`/payment/success?order=${order.orderNumber}`, { replace: true });
      return;
    }
    try {
      const result = await payWithRazorpay(order.orderNumber);
      if (result.status === 'success') {
        navigate(`/payment/success?order=${order.orderNumber}`, { replace: true });
      } else {
        const reason = result.status === 'dismissed' ? 'Payment was cancelled' : result.reason;
        navigate(`/payment/failure?order=${order.orderNumber}&reason=${encodeURIComponent(reason || '')}`, { replace: true });
      }
    } catch (e) {
      navigate(`/payment/failure?order=${order.orderNumber}&reason=${encodeURIComponent(errorMessage(e, e.message))}`, { replace: true });
    } finally {
      refresh();
    }
  };

  return (
    <div className="container-nt py-5">
      <h1 className="text-2xl font-extrabold">Checkout</h1>
      <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          <Step n={1} title="Delivery address" icon={MapPin} done={!!address}>
            {addresses.length === 0 && !showAddressForm && <p className="text-sm text-earth-500">No saved addresses yet.</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              {addresses.map((a) => (
                <button key={a.id} onClick={() => setAddressId(a.id)}
                  className={`rounded-2xl border-2 p-3 text-left text-sm transition ${a.id === addressId ? 'border-leaf-600 bg-leaf-50' : 'border-earth-100 hover:border-earth-300'}`}>
                  <p className="font-bold">{a.label} {a.defaultAddress && <span className="chip ml-1 bg-earth-100 text-earth-600">Default</span>}</p>
                  <p className="mt-1 text-earth-700">{a.fullName} · {a.phone}</p>
                  <p className="text-earth-500">{[a.line1, a.line2, a.landmark, a.city, a.district].filter(Boolean).join(', ')} - {a.pincode}</p>
                </button>
              ))}
            </div>
            <button className="btn-ghost mt-3 px-2 text-leaf-700" onClick={() => setShowAddressForm(true)}>
              <Plus className="h-4 w-4" /> Add new address
            </button>
          </Step>

          <Step n={2} title="Delivery slot" icon={CalendarClock} done={!!slotId}>
            {!address ? (
              <p className="text-sm text-earth-500">Select an address to see delivery slots.</p>
            ) : !options ? (
              <div className="flex items-center gap-2 text-sm text-earth-500"><Spinner className="h-4 w-4" /> Checking availability for {address.pincode}...</div>
            ) : !options.serviceable ? (
              <p className="flex gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700"><AlertTriangle className="h-4 w-4 shrink-0" /> {options.message}</p>
            ) : (
              <>
                {options.sameDayPossible ? (
                  <p className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-leaf-700"><Zap className="h-4 w-4 fill-sun-400 text-sun-500" /> Same-day delivery available for {address.pincode}</p>
                ) : (
                  <p className="mb-3 text-sm text-earth-500">Same-day delivery is not available right now for this PIN code - choose a slot for tomorrow.</p>
                )}
                <div className="mb-3 flex gap-2">
                  {options.days.map((d, i) => (
                    <button key={d.date} onClick={() => { setDayIndex(i); setSlotId(d.slots.find((s) => s.available)?.slotId ?? null); }}
                      className={`rounded-xl border px-4 py-2 text-sm font-semibold ${i === dayIndex ? 'border-leaf-600 bg-leaf-600 text-white' : 'border-earth-200 text-earth-700'}`}>
                      {d.label} <span className="block text-xs font-normal opacity-80">{formatDate(d.date, { day: 'numeric', month: 'short' })}</span>
                    </button>
                  ))}
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {day?.slots.map((s) => (
                    <button key={s.slotId} disabled={!s.available} onClick={() => setSlotId(s.slotId)}
                      className={`rounded-xl border p-3 text-left text-sm transition ${!s.available ? 'cursor-not-allowed border-earth-100 bg-earth-50 text-earth-400' : s.slotId === slotId ? 'border-leaf-600 bg-leaf-50 font-semibold' : 'border-earth-200 hover:border-leaf-400'}`}>
                      {s.label}
                      {!s.available && <span className="block text-xs">{s.reason}</span>}
                    </button>
                  ))}
                </div>
                {day && !day.slots.some((s) => s.available) && <p className="mt-2 text-sm text-red-600">No slots left for {day.label.toLowerCase()}. Please choose another day.</p>}
              </>
            )}
          </Step>

          <Step n={3} title="Payment method" icon={CreditCard} done>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                ['RAZORPAY', 'Pay online', 'UPI, cards, net banking & wallets via Razorpay', CreditCard],
                ['COD', 'Cash on delivery', 'Pay in cash or UPI when your order arrives', Banknote],
              ].map(([value, title, text, Icon]) => (
                <button key={value} onClick={() => setPaymentMethod(value)}
                  className={`flex gap-3 rounded-2xl border-2 p-3 text-left text-sm ${paymentMethod === value ? 'border-leaf-600 bg-leaf-50' : 'border-earth-100 hover:border-earth-300'}`}>
                  <Icon className="mt-0.5 h-5 w-5 shrink-0 text-leaf-700" />
                  <span><b>{title}</b><span className="block text-earth-500">{text}</span></span>
                </button>
              ))}
            </div>
            <textarea className="input mt-3" rows={2} maxLength={500} placeholder="Delivery instructions (optional) e.g. call before arriving"
              value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Step>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-40 lg:self-start">
          <div className="card p-4">
            <p className="mb-3 font-bold">Order summary</p>
            {!priced ? (
              <p className="text-sm text-earth-500">{address ? 'Calculating...' : 'Select an address to see the final amount.'}</p>
            ) : (
              <>
                <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                  {priced.items.map((i) => (
                    <div key={i.productId} className="flex items-center gap-2 text-sm">
                      <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg"><ProductImage src={i.imageUrl} name={i.name} emojiSize="text-lg" /></div>
                      <span className="min-w-0 flex-1 truncate">{i.name} <span className="text-earth-400">× {i.quantity}</span></span>
                      <span className="font-semibold">{money(i.lineTotal)}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-3 border-t border-earth-100 pt-3"><BillSummary cart={priced} deliveryPending /></div>
                {priced.issues?.length > 0 && (
                  <div className="mt-3 rounded-xl bg-red-50 p-3 text-xs text-red-700">
                    {priced.issues.map((s) => <p key={s}>• {s}</p>)}
                    <Link to="/cart" className="mt-1 inline-block font-semibold underline">Fix in cart</Link>
                  </div>
                )}
              </>
            )}
            <button className="btn-primary mt-4 w-full py-3 text-base" disabled={!canPlace} onClick={placeOrder}>
              {placing && <Spinner className="h-4 w-4 text-white" />}
              {paymentMethod === 'COD' ? 'Place order' : `Pay ${priced ? money(priced.total) : ''}`}
            </button>
            <p className="mt-2 text-center text-xs text-earth-400">🔒 Payments are verified securely on our server</p>
          </div>
        </aside>
      </div>

      <Modal open={showAddressForm} onClose={() => setShowAddressForm(false)} title="Add delivery address" size="max-w-2xl">
        <AddressForm onSubmit={saveAddress} onCancel={addresses.length ? () => setShowAddressForm(false) : undefined} />
      </Modal>
    </div>
  );
}
