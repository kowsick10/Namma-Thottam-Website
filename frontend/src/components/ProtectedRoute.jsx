import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { PageLoader } from './ui';

/** Requires a logged-in user. Pass adminOnly to also require ROLE_ADMIN. */
export default function ProtectedRoute({ adminOnly = false }) {
  const { user, isAdmin, initializing } = useAuth();
  const location = useLocation();

  if (initializing) return <PageLoader label="Checking your session..." />;
  if (!user) {
    return <Navigate to={adminOnly ? '/admin/login' : '/login'} replace state={{ from: location.pathname + location.search }} />;
  }
  if (adminOnly && !isAdmin) return <Navigate to="/" replace />;
  return <Outlet />;
}
