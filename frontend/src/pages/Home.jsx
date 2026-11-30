import { useCallback, useEffect, useState } from 'react';
import { Leaf, ShieldCheck, Truck, Zap } from 'lucide-react';
import { catalogApi } from '../api/services';
import { errorMessage } from '../api/client';
import BannerCarousel from '../components/BannerCarousel';
import CategoryGrid from '../components/CategoryGrid';
import ProductRail from '../components/ProductRail';
import { ErrorState, Skeleton } from '../components/ui';
import { useLocationCtx } from '../context/LocationContext';
import { money } from '../utils/format';

const PROMISES = [
  { icon: Zap, title: 'Same-day delivery', text: 'In select Tamil Nadu PIN codes' },
  { icon: Leaf, title: '100% natural', text: 'No chemicals, no refined sugar' },
  { icon: Truck, title: 'Farm to home', text: 'Sourced directly from farmers' },
  { icon: ShieldCheck, title: 'Secure payments', text: 'Razorpay & Cash on Delivery' },
];

export default function Home() {
  const [home, setHome] = useState(null);
  const [coupons, setCoupons] = useState([]);
  const [error, setError] = useState('');
  const { location, openPicker } = useLocationCtx();

  const load = useCallback(() => {
    setError('');
    catalogApi.home().then(setHome).catch((e) => setError(errorMessage(e)));
    catalogApi.coupons().then(setCoupons).catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (error) {
    return (
      <div className="container-nt py-10">
        <ErrorState message={error} onRetry={load} />
      </div>
    );
  }

  const loading = !home;

  return (
    <div className="container-nt pt-4">
      {loading ? <Skeleton className="h-[200px] w-full rounded-3xl sm:h-[230px]" /> : <BannerCarousel banners={home.banners} />}

      {location?.serviceable ? (
        <div className="mt-4 flex items-center gap-2 rounded-2xl bg-leaf-50 px-4 py-2.5 text-sm text-leaf-800">
          <Zap className="h-4 w-4 shrink-0 fill-sun-400 text-sun-500" />
          <span>
            <b>{location.areaName}:</b> {location.message}. Free delivery above {money(location.freeDeliveryAbove)}.
          </span>
        </div>
      ) : (
        <button onClick={openPicker} className="mt-4 flex w-full items-center gap-2 rounded-2xl bg-sun-400/20 px-4 py-2.5 text-left text-sm text-earth-800">
          📍 <span>Enter your PIN code to check same-day delivery in your area →</span>
        </button>
      )}

      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {PROMISES.map(({ icon: Icon, title, text }) => (
          <div key={title} className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-earth-100">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-leaf-50 text-leaf-700">
              <Icon className="h-5 w-5" />
            </span>
            <div className="leading-tight">
              <p className="text-sm font-bold">{title}</p>
              <p className="text-xs text-earth-500">{text}</p>
            </div>
          </div>
        ))}
      </div>

      <CategoryGrid categories={home?.categories || []} loading={loading} />

      <ProductRail title="Today's special offers" subtitle="Fresh deals picked for today" products={home?.todaysSpecials} loading={loading} seeAllTo="/products?sort=popular" />

      {coupons.length > 0 && (
        <section className="mt-8 grid gap-3 sm:grid-cols-3">
          {coupons.slice(0, 3).map((c) => (
            <div key={c.id} className="relative overflow-hidden rounded-2xl border-2 border-dashed border-earth-300 bg-earth-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-earth-500">Use code</p>
              <p className="text-xl font-extrabold tracking-wider text-earth-700">{c.code}</p>
              <p className="mt-1 text-sm text-earth-600">{c.description}</p>
              <span className="absolute -right-3 -top-3 text-6xl opacity-20">🎟️</span>
            </div>
          ))}
        </section>
      )}

      <ProductRail title="Best sellers" subtitle="Loved by families across Tamil Nadu" products={home?.bestSellers} loading={loading} seeAllTo="/products?sort=popular" />
      <ProductRail title="Recommended for you" products={home?.recommended} loading={loading} />
      <ProductRail title="Recently added" subtitle="New from our farms" products={home?.recentlyAdded} loading={loading} seeAllTo="/products?sort=newest" />

      <section className="mt-10 overflow-hidden rounded-3xl bg-gradient-to-r from-earth-700 to-earth-500 p-6 text-white sm:p-10">
        <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-center">
          <img src="/logo.png" alt="" className="h-24 w-24 rounded-full bg-white object-contain p-1" />
          <div>
            <h2 className="text-2xl font-extrabold text-white">From our thottam to your thali</h2>
            <p className="mt-2 max-w-2xl text-sm text-white/85">
              Banana leaves cut at dawn, tender coconuts from Pollachi, chekku oils pressed the traditional way and heritage
              rice grown by Tamil farmers. Every product is natural, honest and good for your family.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
