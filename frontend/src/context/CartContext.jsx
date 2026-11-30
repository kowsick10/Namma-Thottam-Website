import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { cartApi } from '../api/services';
import { errorMessage } from '../api/client';
import { useAuth } from './AuthContext';
import { useLocationCtx } from './LocationContext';

const CartContext = createContext(null);
const GUEST_KEY = 'nt_guest_cart';
const MAX_QTY = 50;

const readGuest = () => {
  try {
    return JSON.parse(localStorage.getItem(GUEST_KEY)) || [];
  } catch {
    return [];
  }
};

/** Snapshot of the product fields needed to render a guest cart line. */
const snapshot = (p) => ({
  productId: p.id ?? p.productId,
  name: p.name,
  slug: p.slug,
  imageUrl: p.imageUrl,
  categoryIcon: p.categoryIcon,
  categorySlug: p.categorySlug,
  unitLabel: p.unitLabel,
  price: Number(p.price),
  sellingPrice: Number(p.sellingPrice),
  stockQuantity: p.stockQuantity,
});

/** Guest carts are priced locally for display only; the server re-prices everything at checkout. */
function buildGuestCart(lines, location) {
  const items = lines.map((l) => ({
    ...l.product,
    quantity: l.quantity,
    lineTotal: l.product.sellingPrice * l.quantity,
    available: l.product.stockQuantity >= l.quantity,
  }));
  const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
  const mrpTotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
  let deliveryCharge = null;
  let deliveryMessage = null;
  if (location?.serviceable) {
    const free = Number(location.freeDeliveryAbove);
    deliveryCharge = subtotal >= free ? 0 : Number(location.deliveryCharge);
    deliveryMessage = deliveryCharge === 0 ? 'Yay! You get FREE delivery' : `Add ₹${(free - subtotal).toFixed(2)} more for FREE delivery`;
  }
  return {
    guest: true,
    items,
    itemCount: items.reduce((s, i) => s + i.quantity, 0),
    mrpTotal,
    subtotal,
    savings: mrpTotal - subtotal,
    discount: 0,
    couponCode: null,
    deliveryCharge,
    deliveryMessage,
    total: subtotal + (deliveryCharge || 0),
    issues: [],
    checkoutAllowed: false,
  };
}

export function CartProvider({ children }) {
  const { user, initializing } = useAuth();
  const { pincode, location } = useLocationCtx();
  const [serverCart, setServerCart] = useState(null);
  const [guestLines, setGuestLines] = useState(readGuest);
  const [busyIds, setBusyIds] = useState({});
  const [loading, setLoading] = useState(false);
  const mergedFor = useRef(null);

  useEffect(() => {
    localStorage.setItem(GUEST_KEY, JSON.stringify(guestLines));
  }, [guestLines]);

  const refresh = useCallback(async () => {
    if (!user) return null;
    setLoading(true);
    try {
      const cart = await cartApi.get(pincode);
      setServerCart(cart);
      return cart;
    } catch (e) {
      toast.error(errorMessage(e, 'Could not load your cart'));
      return null;
    } finally {
      setLoading(false);
    }
  }, [user, pincode]);

  // On login: merge the guest cart into the server cart once, then load it.
  useEffect(() => {
    if (initializing) return;
    if (!user) {
      setServerCart(null);
      mergedFor.current = null;
      return;
    }
    const lines = readGuest();
    if (lines.length && mergedFor.current !== user.id) {
      mergedFor.current = user.id;
      cartApi
        .merge(lines.map((l) => ({ productId: l.product.productId, quantity: l.quantity })), pincode)
        .then((cart) => {
          setServerCart(cart);
          setGuestLines([]);
        })
        .catch(() => refresh());
    } else {
      mergedFor.current = user.id;
      refresh();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, initializing, pincode]);

  const withBusy = useCallback(async (productId, fn) => {
    setBusyIds((b) => ({ ...b, [productId]: true }));
    try {
      return await fn();
    } catch (e) {
      toast.error(errorMessage(e));
      return null;
    } finally {
      setBusyIds((b) => {
        const next = { ...b };
        delete next[productId];
        return next;
      });
    }
  }, []);

  const setQuantity = useCallback(
    async (product, quantity) => {
      const productId = product.id ?? product.productId;
      if (quantity > MAX_QTY) {
        toast.error(`You can add at most ${MAX_QTY} of an item`);
        return;
      }
      if (product.stockQuantity !== undefined && quantity > product.stockQuantity) {
        toast.error(`Only ${product.stockQuantity} left in stock`);
        return;
      }
      if (!user) {
        setGuestLines((lines) => {
          const rest = lines.filter((l) => l.product.productId !== productId);
          if (quantity <= 0) return rest;
          const existing = lines.find((l) => l.product.productId === productId);
          const line = { product: existing?.product || snapshot(product), quantity };
          return existing ? lines.map((l) => (l.product.productId === productId ? line : l)) : [...lines, line];
        });
        return;
      }
      const inCart = serverCart?.items.some((i) => i.productId === productId);
      await withBusy(productId, async () => {
        let cart;
        if (!inCart && quantity > 0) cart = await cartApi.add(productId, quantity, pincode);
        else if (quantity <= 0) cart = await cartApi.remove(productId, pincode);
        else cart = await cartApi.update(productId, quantity, pincode);
        setServerCart(cart);
      });
    },
    [user, serverCart, pincode, withBusy],
  );

  const quantities = useMemo(() => {
    const map = {};
    if (user) serverCart?.items.forEach((i) => (map[i.productId] = i.quantity));
    else guestLines.forEach((l) => (map[l.product.productId] = l.quantity));
    return map;
  }, [user, serverCart, guestLines]);

  const add = useCallback((product) => setQuantity(product, (quantities[product.id] || 0) + 1), [setQuantity, quantities]);
  const remove = useCallback((product) => setQuantity(product, 0), [setQuantity]);

  const applyCoupon = useCallback(
    async (code) => {
      const cart = await cartApi.applyCoupon(code, pincode);
      setServerCart(cart);
      return cart;
    },
    [pincode],
  );

  const removeCoupon = useCallback(async () => {
    const cart = await cartApi.removeCoupon(pincode);
    setServerCart(cart);
  }, [pincode]);

  const cart = useMemo(
    () => (user ? serverCart : buildGuestCart(guestLines, location)),
    [user, serverCart, guestLines, location],
  );

  const value = useMemo(
    () => ({
      cart,
      loading,
      quantities,
      busyIds,
      count: cart?.itemCount || 0,
      add,
      remove,
      setQuantity,
      applyCoupon,
      removeCoupon,
      refresh,
      resetAfterOrder: () => setServerCart((c) => (c ? { ...c, items: [], itemCount: 0, couponCode: null } : c)),
    }),
    [cart, loading, quantities, busyIds, add, remove, setQuantity, applyCoupon, removeCoupon, refresh],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);
