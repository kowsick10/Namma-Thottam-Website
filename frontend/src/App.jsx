import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { PageLoader } from './components/ui';
import CustomerLayout from './components/layout/CustomerLayout';
import ProtectedRoute from './components/ProtectedRoute';

import Home from './pages/Home';
import ProductListing from './pages/ProductListing';
import SearchResults from './pages/SearchResults';
import ProductDetails from './pages/ProductDetails';
import Cart from './pages/Cart';
import Checkout from './pages/Checkout';
import PaymentSuccess from './pages/PaymentSuccess';
import PaymentFailure from './pages/PaymentFailure';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import ForgotPassword from './pages/auth/ForgotPassword';
import ResetPassword from './pages/auth/ResetPassword';
import AccountLayout from './pages/account/AccountLayout';
import Profile from './pages/account/Profile';
import MyOrders from './pages/account/MyOrders';
import OrderTracking from './pages/account/OrderTracking';
import Addresses from './pages/account/Addresses';
import PaymentHistory from './pages/account/PaymentHistory';
import StaticPage from './pages/StaticPage';
import NotFound from './pages/NotFound';

const AdminLogin = lazy(() => import('./admin/AdminLogin'));
const AdminLayout = lazy(() => import('./admin/AdminLayout'));
const Dashboard = lazy(() => import('./admin/Dashboard'));
const AdminProducts = lazy(() => import('./admin/Products'));
const AdminCategories = lazy(() => import('./admin/Categories'));
const AdminOrders = lazy(() => import('./admin/Orders'));
const AdminCustomers = lazy(() => import('./admin/Customers'));
const AdminInventory = lazy(() => import('./admin/Inventory'));
const AdminDelivery = lazy(() => import('./admin/Delivery'));
const AdminCoupons = lazy(() => import('./admin/Coupons'));
const AdminPayments = lazy(() => import('./admin/Payments'));
const AdminBanners = lazy(() => import('./admin/Banners'));
const AdminReports = lazy(() => import('./admin/Reports'));

export default function App() {
  return (
    <Suspense fallback={<PageLoader />}>
    <Routes>
      {/* ---------------- Customer website ---------------- */}
      <Route element={<CustomerLayout />}>
        <Route index element={<Home />} />
        <Route path="products" element={<ProductListing />} />
        <Route path="category/:slug" element={<ProductListing />} />
        <Route path="search" element={<SearchResults />} />
        <Route path="product/:slug" element={<ProductDetails />} />
        <Route path="cart" element={<Cart />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="forgot-password" element={<ForgotPassword />} />
        <Route path="reset-password" element={<ResetPassword />} />
        {['about', 'contact', 'privacy', 'terms', 'refund-policy', 'delivery-policy'].map((p) => (
          <Route key={p} path={p} element={<StaticPage />} />
        ))}

        <Route element={<ProtectedRoute />}>
          <Route path="checkout" element={<Checkout />} />
          <Route path="payment/success" element={<PaymentSuccess />} />
          <Route path="payment/failure" element={<PaymentFailure />} />
          <Route path="account" element={<AccountLayout />}>
            <Route index element={<Navigate to="profile" replace />} />
            <Route path="profile" element={<Profile />} />
            <Route path="orders" element={<MyOrders />} />
            <Route path="orders/:orderNumber" element={<OrderTracking />} />
            <Route path="addresses" element={<Addresses />} />
            <Route path="payments" element={<PaymentHistory />} />
          </Route>
        </Route>
        <Route path="*" element={<NotFound />} />
      </Route>

      {/* ---------------- Admin dashboard ---------------- */}
      <Route path="admin/login" element={<AdminLogin />} />
      <Route path="admin" element={<ProtectedRoute adminOnly />}>
        <Route element={<AdminLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="products" element={<AdminProducts />} />
          <Route path="categories" element={<AdminCategories />} />
          <Route path="orders" element={<AdminOrders />} />
          <Route path="customers" element={<AdminCustomers />} />
          <Route path="inventory" element={<AdminInventory />} />
          <Route path="delivery" element={<AdminDelivery />} />
          <Route path="coupons" element={<AdminCoupons />} />
          <Route path="payments" element={<AdminPayments />} />
          <Route path="banners" element={<AdminBanners />} />
          <Route path="reports" element={<AdminReports />} />
        </Route>
      </Route>
    </Routes>
    </Suspense>
  );
}
