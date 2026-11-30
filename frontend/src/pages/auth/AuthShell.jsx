import { Link } from 'react-router-dom';

/** Shared two-column frame for login / register / password pages. */
export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="container-nt flex min-h-[75vh] items-center justify-center py-10">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl bg-white shadow-xl ring-1 ring-earth-100 md:grid-cols-2">
        <div className="hidden flex-col items-center justify-center bg-gradient-to-br from-leaf-600 to-leaf-800 p-10 text-center text-white md:flex">
          <img src="/logo.png" alt="Namma Thottam" className="h-40 w-40 rounded-full bg-white object-contain p-1 shadow-lg" />
          <h2 className="mt-6 text-2xl font-extrabold text-white">Vanakkam!</h2>
          <p className="mt-2 text-sm text-leaf-50/90">Natural and traditional products from Tamil Nadu farms, delivered fresh to your home.</p>
        </div>
        <div className="p-6 sm:p-10">
          <Link to="/" className="mb-6 flex items-center gap-2 md:hidden">
            <img src="/logo.png" alt="" className="h-12 w-12 rounded-full object-contain" />
            <span className="text-lg font-extrabold text-leaf-700">Namma Thottam</span>
          </Link>
          <h1 className="text-2xl font-extrabold">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-earth-500">{subtitle}</p>}
          <div className="mt-6">{children}</div>
          {footer && <div className="mt-6 text-center text-sm text-earth-600">{footer}</div>}
        </div>
      </div>
    </div>
  );
}
