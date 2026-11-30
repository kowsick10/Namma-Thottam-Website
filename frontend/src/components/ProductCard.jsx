import { Link } from 'react-router-dom';
import { Clock } from 'lucide-react';
import ProductImage from './ProductImage';
import QuantityControl from './QuantityControl';
import { money } from '../utils/format';
import { useLocationCtx } from '../context/LocationContext';

export default function ProductCard({ product }) {
  const { location } = useLocationCtx();
  const lowStock = product.inStock && product.stockQuantity <= 5;

  return (
    <div className="card group flex h-full flex-col overflow-hidden p-2.5 transition hover:-translate-y-0.5 hover:shadow-md">
      <Link to={`/product/${product.slug}`} className="relative block aspect-square overflow-hidden rounded-xl">
        <ProductImage src={product.imageUrl} name={product.name} categoryIcon={product.categoryIcon}
          className="transition duration-300 group-hover:scale-105" />
        {product.discountPercent > 0 && (
          <span className="absolute left-0 top-2 rounded-r-lg bg-leaf-600 px-2 py-0.5 text-[11px] font-bold text-white">
            {product.discountPercent}% OFF
          </span>
        )}
        {!product.inStock && (
          <span className="absolute inset-0 flex items-center justify-center bg-white/60 text-sm font-bold text-earth-600">
            Out of stock
          </span>
        )}
      </Link>

      <div className="mt-2 flex flex-1 flex-col">
        {location?.sameDayAvailable && product.inStock && (
          <span className="mb-1 inline-flex w-fit items-center gap-1 rounded-md bg-earth-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-earth-600">
            <Clock className="h-3 w-3" /> Same day
          </span>
        )}
        <Link to={`/product/${product.slug}`} className="line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-tight text-earth-900 hover:text-leaf-700">
          {product.name}
        </Link>
        <p className="mt-0.5 text-xs text-earth-400">{product.unitLabel}</p>
        {lowStock && <p className="mt-0.5 text-[11px] font-semibold text-orange-600">Only {product.stockQuantity} left</p>}

        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <div className="leading-tight">
            <div className="text-sm font-bold">{money(product.sellingPrice)}</div>
            {product.discountPercent > 0 && <div className="text-xs text-earth-400 line-through">{money(product.price)}</div>}
          </div>
          <QuantityControl product={product} />
        </div>
      </div>
    </div>
  );
}
