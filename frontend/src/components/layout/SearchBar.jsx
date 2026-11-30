import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { catalogApi } from '../../api/services';
import { money } from '../../utils/format';
import ProductImage from '../ProductImage';

const PLACEHOLDERS = ['"banana leaves"', '"coconut"', '"gingelly oil"', '"palm jaggery"', '"country eggs"', '"black rice"'];

export default function SearchBar({ className = '' }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [q, setQ] = useState(params.get('q') || '');
  const [suggestions, setSuggestions] = useState([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [ph, setPh] = useState(0);
  const boxRef = useRef(null);

  // Rotating placeholder like quick-commerce apps.
  useEffect(() => {
    const t = setInterval(() => setPh((i) => (i + 1) % PLACEHOLDERS.length), 2500);
    return () => clearInterval(t);
  }, []);

  // Debounced suggestions.
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setSuggestions([]);
      return undefined;
    }
    const t = setTimeout(() => {
      catalogApi.suggest(term).then(setSuggestions).catch(() => setSuggestions([]));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    const onClick = (e) => !boxRef.current?.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const submit = (term = q) => {
    const value = term.trim();
    if (!value) return;
    setOpen(false);
    navigate(`/search?q=${encodeURIComponent(value)}`);
  };

  const onKeyDown = (e) => {
    if (!open || suggestions.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, suggestions.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, -1));
    } else if (e.key === 'Enter' && active >= 0) {
      e.preventDefault();
      setOpen(false);
      navigate(`/product/${suggestions[active].slug}`);
    }
  };

  return (
    <div ref={boxRef} className={`relative ${className}`}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="flex h-11 items-center gap-2 rounded-xl border border-earth-200 bg-earth-50 px-3 focus-within:border-leaf-500 focus-within:bg-white"
      >
        <Search className="h-4 w-4 shrink-0 text-earth-400" />
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder={`Search ${PLACEHOLDERS[ph]}`}
          className="h-full w-full bg-transparent text-sm outline-none placeholder:text-earth-400"
          aria-label="Search products"
        />
        {q && (
          <button type="button" onClick={() => setQ('')} className="text-earth-400 hover:text-earth-700" aria-label="Clear search">
            <X className="h-4 w-4" />
          </button>
        )}
      </form>

      {open && suggestions.length > 0 && (
        <div className="absolute left-0 right-0 top-12 z-40 overflow-hidden rounded-2xl border border-earth-100 bg-white shadow-xl">
          {suggestions.map((s, i) => (
            <button
              key={s.id}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setOpen(false);
                navigate(`/product/${s.slug}`);
              }}
              className={`flex w-full items-center gap-3 px-3 py-2 text-left ${i === active ? 'bg-leaf-50' : 'hover:bg-earth-50'}`}
            >
              <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg">
                <ProductImage src={s.imageUrl} name={s.name} categoryIcon={s.categoryIcon} emojiSize="text-xl" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{s.name}</p>
                <p className="text-xs text-earth-400">{s.categoryName} · {s.unitLabel}</p>
              </div>
              <span className="text-sm font-bold">{money(s.sellingPrice)}</span>
            </button>
          ))}
          <button
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => submit()}
            className="w-full border-t border-earth-100 px-3 py-2.5 text-left text-sm font-semibold text-leaf-700 hover:bg-leaf-50"
          >
            See all results for “{q.trim()}”
          </button>
        </div>
      )}
    </div>
  );
}
