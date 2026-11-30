import { Link } from 'react-router-dom';
import { assetUrl } from '../utils/format';
import { Skeleton } from './ui';

const BG = ['bg-leaf-50', 'bg-amber-50', 'bg-earth-50', 'bg-lime-50', 'bg-orange-50', 'bg-emerald-50', 'bg-yellow-50', 'bg-stone-100'];

export default function CategoryGrid({ categories, loading }) {
  return (
    <section className="mt-8">
      <h2 className="section-title mb-3">Shop by category</h2>
      <div className="grid grid-cols-4 gap-2.5 sm:gap-4 md:grid-cols-8">
        {loading
          ? Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="aspect-[4/5]" />)
          : categories.map((c, i) => (
              <Link key={c.id} to={`/category/${c.slug}`} className="group flex flex-col items-center text-center">
                <div className={`flex aspect-square w-full items-center justify-center overflow-hidden rounded-2xl ${BG[i % BG.length]} transition group-hover:shadow-md`}>
                  {c.imageUrl ? (
                    <img src={assetUrl(c.imageUrl)} alt={c.name} className="h-full w-full object-cover" />
                  ) : (
                    <span className="text-3xl transition group-hover:scale-110 sm:text-5xl">{c.icon || '🌱'}</span>
                  )}
                </div>
                <span className="mt-1.5 line-clamp-2 text-[11px] font-semibold leading-tight text-earth-800 sm:text-sm">{c.name}</span>
              </Link>
            ))}
      </div>
    </section>
  );
}
