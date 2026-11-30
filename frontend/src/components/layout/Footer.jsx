import { Link } from 'react-router-dom';
import { Mail, MapPin, Phone } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="mt-16 bg-leaf-900 text-leaf-50">
      <div className="container-nt grid gap-8 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <div className="flex items-center gap-3">
            <img src="/logo.png" alt="Namma Thottam" className="h-16 w-16 rounded-full bg-white object-contain p-0.5" />
            <div>
              <p className="text-xl font-extrabold text-white">Namma Thottam</p>
              <p className="text-sm italic text-leaf-200">Go Natural... Live Healthy...</p>
            </div>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-leaf-100/80">
            Natural sweets, banana leaves, coconuts, farm-fresh vegetables, wood pressed oils and heritage rice - sourced
            from Tamil Nadu farmers and delivered to your doorstep.
          </p>
        </div>

        <div>
          <h4 className="mb-3 font-bold text-white">Shop</h4>
          <ul className="space-y-2 text-sm text-leaf-100/80">
            <li><Link to="/category/fresh-vegetables" className="hover:text-white">Fresh Vegetables</Link></li>
            <li><Link to="/category/banana-leaves" className="hover:text-white">Banana Leaves</Link></li>
            <li><Link to="/category/natural-oils" className="hover:text-white">Natural Oils</Link></li>
            <li><Link to="/category/rice-grains" className="hover:text-white">Traditional Rice & Grains</Link></li>
            <li><Link to="/category/natural-sweets" className="hover:text-white">Natural Sweets</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="mb-3 font-bold text-white">Company</h4>
          <ul className="space-y-2 text-sm text-leaf-100/80">
            <li><Link to="/about" className="hover:text-white">About us</Link></li>
            <li><Link to="/contact" className="hover:text-white">Contact</Link></li>
            <li><Link to="/privacy" className="hover:text-white">Privacy policy</Link></li>
            <li><Link to="/terms" className="hover:text-white">Terms & conditions</Link></li>
            <li><Link to="/refund-policy" className="hover:text-white">Cancellation & refund policy</Link></li>
            <li><Link to="/delivery-policy" className="hover:text-white">Delivery policy</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="mb-3 font-bold text-white">Contact</h4>
          <ul className="space-y-3 text-sm text-leaf-100/80">
            <li className="flex gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0" /> Serving customers across Tamil Nadu</li>
            <li className="flex gap-2"><Phone className="mt-0.5 h-4 w-4 shrink-0" /> Customer care: 9 AM - 8 PM, all days</li>
            <li className="flex gap-2"><Mail className="mt-0.5 h-4 w-4 shrink-0" /> Use the Contact page to reach us</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-nt flex flex-col items-center justify-between gap-2 py-4 text-xs text-leaf-100/60 sm:flex-row">
          <p>© {new Date().getFullYear()} Namma Thottam. All rights reserved.</p>
          <p>Secure payments by Razorpay · Cash on Delivery available</p>
        </div>
      </div>
    </footer>
  );
}
