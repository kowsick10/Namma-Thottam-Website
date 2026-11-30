import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { assetUrl } from '../utils/format';

const DECOR = ['🥥🍃🌾', '🫙🌿🥜', '🍚🌾🌞'];

export default function BannerCarousel({ banners }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!banners?.length || banners.length < 2) return undefined;
    const t = setInterval(() => setIndex((i) => (i + 1) % banners.length), 5000);
    return () => clearInterval(t);
  }, [banners]);

  if (!banners?.length) return null;

  return (
    <div className="relative overflow-hidden rounded-3xl">
      <div className="flex transition-transform duration-700" style={{ transform: `translateX(-${index * 100}%)` }}>
        {banners.map((b, i) => (
          <Link
            key={b.id}
            to={b.linkUrl || '/products'}
            className="relative flex min-h-[170px] w-full shrink-0 items-center overflow-hidden px-6 py-8 text-white sm:min-h-[230px] sm:px-10"
            style={{ background: `linear-gradient(120deg, ${b.bgColor || '#2e7d32'} 0%, ${b.bgColor || '#2e7d32'}cc 60%, #1b4d22 100%)` }}
          >
            {b.imageUrl && (
              <img src={assetUrl(b.imageUrl)} alt="" className="absolute inset-0 h-full w-full object-cover opacity-40" />
            )}
            <div className="relative z-10 max-w-lg">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/80">Namma Thottam</p>
              <h2 className="mt-1 text-2xl font-extrabold leading-tight text-white sm:text-4xl">{b.title}</h2>
              {b.subtitle && <p className="mt-2 text-sm text-white/90 sm:text-base">{b.subtitle}</p>}
              <span className="mt-4 inline-block rounded-xl bg-white px-4 py-2 text-sm font-bold text-leaf-700 shadow">
                Shop now
              </span>
            </div>
            <div className="pointer-events-none absolute -right-4 bottom-0 hidden select-none text-[110px] leading-none opacity-90 sm:block">
              {DECOR[i % DECOR.length]}
            </div>
          </Link>
        ))}
      </div>
      {banners.length > 1 && (
        <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">
          {banners.map((b, i) => (
            <button
              key={b.id}
              onClick={() => setIndex(i)}
              className={`h-1.5 rounded-full transition-all ${i === index ? 'w-6 bg-white' : 'w-1.5 bg-white/60'}`}
              aria-label={`Show banner ${i + 1}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
