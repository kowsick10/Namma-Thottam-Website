import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BadgeCheck, Clock, Leaf, MapPin, Truck } from 'lucide-react';
import { catalogApi } from '../api/services';
import { errorMessage } from '../api/client';
import ProductImage from '../components/ProductImage';
import QuantityControl from '../components/QuantityControl';
import ProductRail from '../components/ProductRail';
import { ErrorState, PageLoader } from '../components/ui';
import { useCart } from '../context/CartContext';
import { useLocationCtx } from '../context/LocationContext';
import { money } from '../utils/format';

export default function ProductDetails() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { quantities, setQuantity } = useCart();
  const { location, openPicker } = useLocationCtx();
  const [product, setProduct] = useState(null);
  const [related, setRelated] = useState(null);
  const [activeImage, setActiveImage] = useState(0);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setProduct(null);
    setRelated(null);
    setError('');
    setActiveImage(0);
    catalogApi.product(slug).then(setProduct).catch((e) => setError(errorMessage(e, 'Product not found')));
    catalogApi.related(slug).then(setRelated).catch(() => setRelated([]));
  }, [slug]);

  useEffect(() => {
    load();
  }, [load]);

  if (error) return <div className="container-nt py-10"><ErrorState message={error} onRetry={load} /></div>;
  if (!product) return <PageLoader />;

  const images = product.images.length ? product.images : [{ id: 0, url: null }];
  const inCart = quantities[product.id] || 0;

  const buyNow = async () => {
    if (!inCart) await setQuantity(product, 1);
    navigate('/cart');
  };

  return (
    <div className="container-nt py-5">
      <nav className="mb-3 text-xs text-earth-400">
        <Link to="/" className="hover:text-leaf-700">Home</Link> /{' '}
        <Link to={`/category/${product.categorySlug}`} className="hover:text-leaf-700">{product.categoryName}</Link> /{' '}
        <span className="text-earth-600">{product.name}</span>
      </nav>

      <div className="grid gap-8 md:grid-cols-2">
        <div>
          <div className="card aspect-square overflow-hidden">
            <ProductImage src={images[activeImage]?.url} name={product.name} categoryIcon={product.categoryIcon} emojiSize="text-[9rem]" />
          </div>
          {images.length > 1 && (
            <div className="mt-3 flex gap-2">
              {images.map((img, i) => (
                <button key={img.id} onClick={() => setActiveImage(i)}
                  className={`h-16 w-16 overflow-hidden rounded-xl border-2 ${i === activeImage ? 'border-leaf-600' : 'border-transparent'}`}>
                  <ProductImage src={img.url} name={product.name} categoryIcon={product.categoryIcon} emojiSize="text-2xl" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <Link to={`/category/${product.categorySlug}`} className="text-sm font-semibold text-leaf-700">{product.categoryIcon} {product.categoryName}</Link>
          <h1 className="mt-1 text-2xl font-extrabold sm:text-3xl">{product.name}</h1>
          <p className="mt-1 text-sm text-earth-500">{product.unitLabel}</p>

          <div className="mt-4 flex items-end gap-3">
            <span className="text-3xl font-extrabold">{money(product.sellingPrice)}</span>
            {product.discountPercent > 0 && (
              <>
                <span className="pb-1 text-base text-earth-400 line-through">MRP {money(product.price)}</span>
                <span className="mb-1 chip bg-leaf-600 text-white">{product.discountPercent}% OFF</span>
              </>
            )}
          </div>
          <p className="text-xs text-earth-400">(Inclusive of all taxes)</p>

          <div className="mt-3">
            {product.inStock ? (
              <span className={`chip ${product.stockQuantity <= 5 ? 'bg-orange-100 text-orange-700' : 'bg-leaf-100 text-leaf-800'}`}>
                {product.stockQuantity <= 5 ? `Hurry! Only ${product.stockQuantity} left` : 'In stock'}
              </span>
            ) : (
              <span className="chip bg-red-100 text-red-700">Out of stock</span>
            )}
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <QuantityControl product={product} size="lg" />
            <button className="btn-earth h-11 px-6" onClick={buyNow} disabled={!product.inStock}>
              Buy now
            </button>
          </div>

          <button onClick={openPicker} className="mt-6 flex w-full items-start gap-3 rounded-2xl bg-leaf-50 p-4 text-left text-sm">
            <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-leaf-700" />
            {location?.serviceable ? (
              <span>
                Delivering to <b>{location.areaName} - {location.pincode}</b>
                <br />
                <span className="text-leaf-800">{location.message}</span>
              </span>
            ) : (
              <span>Check delivery availability for your PIN code →</span>
            )}
          </button>

          <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs text-earth-600">
            <div className="rounded-xl bg-white p-3 ring-1 ring-earth-100"><Leaf className="mx-auto mb-1 h-5 w-5 text-leaf-600" />100% natural</div>
            <div className="rounded-xl bg-white p-3 ring-1 ring-earth-100"><Clock className="mx-auto mb-1 h-5 w-5 text-leaf-600" />Same-day in select areas</div>
            <div className="rounded-xl bg-white p-3 ring-1 ring-earth-100"><Truck className="mx-auto mb-1 h-5 w-5 text-leaf-600" />Farm to home</div>
          </div>

          {product.description && (
            <div className="mt-6">
              <h2 className="mb-2 flex items-center gap-2 font-bold"><BadgeCheck className="h-5 w-5 text-leaf-600" /> Product details</h2>
              <p className="whitespace-pre-line text-sm leading-relaxed text-earth-700">{product.description}</p>
            </div>
          )}
        </div>
      </div>

      <ProductRail title="You may also like" subtitle={`More from ${product.categoryName}`} products={related} loading={related === null} />
    </div>
  );
}
