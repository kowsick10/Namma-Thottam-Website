import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import ProductCard from './ProductCard';
import { ProductCardSkeleton } from './ui';

/** Horizontally scrollable product row used for home page sections. */
export default function ProductRail({ title, subtitle, products, loading, seeAllTo }) {
  const scroller = useRef(null);
  const scroll = (dir) => scroller.current?.scrollBy({ left: dir * 600, behavior: 'smooth' });

  if (!loading && (!products || products.length === 0)) return null;

  return (
    <section className="mt-8">
      <div className="mb-3 flex items-end justify-between gap-3">
        <div>
          <h2 className="section-title">{title}</h2>
          {subtitle && <p className="text-xs text-earth-500 sm:text-sm">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-1">
          {seeAllTo && (
            <Link to={seeAllTo} className="mr-2 text-sm font-semibold text-leaf-700 hover:underline">
              See all
            </Link>
          )}
          <button className="hidden rounded-full border border-earth-200 bg-white p-1.5 hover:bg-earth-50 md:block" onClick={() => scroll(-1)} aria-label="Scroll left">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button className="hidden rounded-full border border-earth-200 bg-white p-1.5 hover:bg-earth-50 md:block" onClick={() => scroll(1)} aria-label="Scroll right">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div ref={scroller} className="no-scrollbar -mx-3 flex snap-x gap-3 overflow-x-auto px-3 pb-2">
        {(loading ? Array.from({ length: 6 }) : products).map((p, i) => (
          <div key={p?.id ?? i} className="w-[44%] shrink-0 snap-start sm:w-[31%] md:w-[23%] lg:w-[16.2%]">
            {loading ? <ProductCardSkeleton /> : <ProductCard product={p} />}
          </div>
        ))}
      </div>
    </section>
  );
}
