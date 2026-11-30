import { Link, useLocation } from 'react-router-dom';

const PAGES = {
  '/about': {
    title: 'About Namma Thottam',
    body: [
      'Namma Thottam ("our garden" in Tamil) brings the goodness of Tamil Nadu\'s farms straight to your kitchen. We work with farmers, oil mills and small producers to offer natural sweets, banana leaves, coconuts, fresh vegetables, wood pressed oils, heritage rice and millets.',
      'Our promise is simple: Go Natural... Live Healthy... No refined sugar, no chemical preservatives and no compromises on freshness. Orders are packed the same day and delivered quickly - same day in select PIN codes.',
    ],
  },
  '/contact': {
    title: 'Contact us',
    body: [
      'Customer care is available 9 AM - 8 PM, all days. For order related questions please mention your order number (it starts with NT).',
      'You can also reach us from the My Orders section after logging in. We usually respond within a few hours.',
    ],
  },
  '/privacy': {
    title: 'Privacy policy',
    body: [
      'We collect only the information needed to process your orders: name, e-mail, mobile number and delivery addresses. Passwords are stored using strong one-way encryption (BCrypt) and are never visible to anyone, including our staff.',
      'Online payments are processed by Razorpay. We never see or store your card, UPI PIN or bank credentials. We do not sell your personal data to anyone.',
    ],
  },
  '/terms': {
    title: 'Terms & conditions',
    body: [
      'Prices and availability are subject to change. Product images are for illustration; natural products may vary slightly in size and colour.',
      'Orders are confirmed once payment is verified (online) or when we accept your Cash on Delivery order. We may cancel orders that cannot be fulfilled, with a full refund of any payment made.',
    ],
  },
  '/refund-policy': {
    title: 'Cancellation & refund policy',
    body: [
      'You can cancel an order from My Orders while it is in "Placed" or "Confirmed" status. Once packed, an order can no longer be cancelled by the customer.',
      'For prepaid orders that are cancelled, the full amount is refunded to the original payment method within 5-7 working days. If you receive a damaged or spoiled item, contact us within 24 hours of delivery for a replacement or refund.',
    ],
  },
  '/delivery-policy': {
    title: 'Delivery policy',
    body: [
      'We currently deliver to selected PIN codes across Tamil Nadu. Enter your PIN code at the top of the page to check serviceability.',
      'Same-day delivery is available only in eligible PIN codes for orders placed before the daily cutoff time shown at checkout. Delivery is free above the minimum order value for your area; otherwise a small delivery charge applies.',
    ],
  },
};

export default function StaticPage() {
  const { pathname } = useLocation();
  const page = PAGES[pathname];
  if (!page) return null;
  return (
    <div className="container-nt max-w-3xl py-10">
      <h1 className="text-3xl font-extrabold">{page.title}</h1>
      <div className="mt-6 space-y-4 leading-relaxed text-earth-700">
        {page.body.map((p) => <p key={p.slice(0, 20)}>{p}</p>)}
      </div>
      <Link to="/" className="btn-primary mt-8">Back to shopping</Link>
    </div>
  );
}
