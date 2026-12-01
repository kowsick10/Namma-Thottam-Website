import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { PageLoader } from './ui';

const LOGIN_FOR_ROLE = {
  ROLE_ADMIN: '/admin/login',
  ROLE_STORE_MANAGER: '/store/login',
  ROLE_DELIVERY_PARTNER: '/partner/login',
};

/**
 * Requires a logged-in user. Pass adminOnly (or role="ROLE_...") to also require a role; users without it
 * are sent to that role's login page.
 */
export default function ProtectedRoute({ adminOnly = false, role }) {
  const { user, initializing } = useAuth();
  const location = useLocation();
  const required = role || (adminOnly ? 'ROLE_ADMIN' : null);
  const loginPath = required ? LOGIN_FOR_ROLE[required] : '/login';

  if (initializing) return <PageLoader label="Checking your session..." />;
  if (!user) {
    return <Navigate to={loginPath} replace state={{ from: location.pathname + location.search }} />;
  }
  if (required && !user.roles?.includes(required)) {
    return <Navigate to={required === 'ROLE_ADMIN' ? '/' : loginPath} replace />;
  }
  return <Outlet />;
}
