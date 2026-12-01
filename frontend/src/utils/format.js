import { ASSET_BASE_URL } from '../config';

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });

export const money = (value) => {
  if (value === null || value === undefined || value === '') return '—';
  const n = Number(value);
  return Number.isInteger(n) ? inr.format(n).replace(/\.00$/, '') : inr.format(n);
};

export const formatDate = (value, opts = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  value ? new Date(value).toLocaleDateString('en-IN', opts) : '—';

export const formatDateTime = (value) =>
  value
    ? new Date(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
    : '—';

/** "16:00:00" -> "4:00 PM" */
export const formatTime = (value) => {
  if (!value) return '';
  const [h, m] = value.split(':').map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
};

/** Today's date (local) as yyyy-MM-dd for <input type="date"> */
export const isoDate = (date = new Date()) => {
  const d = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return d.toISOString().slice(0, 10);
};

export const ORDER_STATUSES = ['PLACED', 'CONFIRMED', 'PACKED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'];

export const statusLabel = (s) =>
  ({
    PLACED: 'Placed',
    CONFIRMED: 'Confirmed',
    PACKED: 'Packed',
    OUT_FOR_DELIVERY: 'Out for delivery',
    DELIVERED: 'Delivered',
    CANCELLED: 'Cancelled',
    PENDING: 'Pending',
    PAID: 'Paid',
    FAILED: 'Failed',
    REFUND_PENDING: 'Refund pending',
    REFUNDED: 'Refunded',
    RAZORPAY: 'Online (Razorpay)',
    COD: 'Cash on Delivery',
    OFFERED: 'Offered',
    ACCEPTED: 'Accepted',
    PICKED_UP: 'Picked up',
    REJECTED: 'Declined',
    EXPIRED: 'Missed',
  })[s] || s;

export const statusColor = (s) =>
  ({
    PLACED: 'bg-sky-100 text-sky-800',
    CONFIRMED: 'bg-indigo-100 text-indigo-800',
    PACKED: 'bg-amber-100 text-amber-800',
    OUT_FOR_DELIVERY: 'bg-orange-100 text-orange-800',
    DELIVERED: 'bg-leaf-100 text-leaf-800',
    CANCELLED: 'bg-red-100 text-red-700',
    PENDING: 'bg-amber-100 text-amber-800',
    PAID: 'bg-leaf-100 text-leaf-800',
    FAILED: 'bg-red-100 text-red-700',
    REFUND_PENDING: 'bg-purple-100 text-purple-800',
    REFUNDED: 'bg-slate-200 text-slate-700',
  })[s] || 'bg-earth-100 text-earth-700';

/** Uploaded images are served by the backend under /uploads; prefix them in production builds. */
export const assetUrl = (url) => {
  if (!url) return null;
  if (/^https?:\/\//i.test(url) || url.startsWith('data:')) return url;
  return `${ASSET_BASE_URL}${url}`;
};

const EMOJI_RULES = [
  [/banana leaf|leaves - full|leaf cut|function pack/i, '🍃'],
  [/banana flower/i, '🌸'],
  [/banana stem/i, '🎋'],
  [/tender coconut|elaneer/i, '🥥'],
  [/coconut|copra/i, '🥥'],
  [/tomato/i, '🍅'],
  [/onion/i, '🧅'],
  [/drumstick/i, '🥢'],
  [/brinjal/i, '🍆'],
  [/lady finger|okra/i, '🫛'],
  [/moringa|curry leaves|keerai/i, '🌿'],
  [/oil/i, '🫙'],
  [/rice|samba|kavuni/i, '🍚'],
  [/millet|ragi|thinai|samai/i, '🌾'],
  [/jaggery|karupatti|sakkarai/i, '🟫'],
  [/mittai|candy|kalkandu/i, '🍬'],
  [/urundai|halwa|sweet/i, '🍮'],
  [/turmeric|powder|pepper|salt|dal/i, '🧂'],
  [/egg/i, '🥚'],
  [/ghee|butter/i, '🧈'],
  [/honey/i, '🍯'],
  [/curd|milk/i, '🥛'],
];

/** Friendly emoji illustration used when a product has no uploaded photo yet. */
export const productEmoji = (name = '', categoryIcon) => {
  for (const [regex, emoji] of EMOJI_RULES) if (regex.test(name)) return emoji;
  return categoryIcon || '🌱';
};

export const TN_PINCODE = /^6[0-4]\d{4}$/;
export const PHONE = /^[6-9]\d{9}$/;
export const PASSWORD = /^(?=.*[A-Za-z])(?=.*\d).{8,64}$/;
