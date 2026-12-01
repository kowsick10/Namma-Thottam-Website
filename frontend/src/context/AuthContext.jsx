import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../api/services';
import { TOKEN_KEY } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [initializing, setInitializing] = useState(true);

  // Restore session from a stored token on first load.
  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setInitializing(false);
      return;
    }
    authApi
      .me()
      .then(setUser)
      .catch(() => localStorage.removeItem(TOKEN_KEY))
      .finally(() => setInitializing(false));
  }, []);

  // The axios interceptor fires this when the backend rejects our token.
  useEffect(() => {
    const onExpired = () => setUser(null);
    window.addEventListener('nt:session-expired', onExpired);
    return () => window.removeEventListener('nt:session-expired', onExpired);
  }, []);

  const startSession = useCallback((auth) => {
    localStorage.setItem(TOKEN_KEY, auth.token);
    setUser(auth.user);
    return auth.user;
  }, []);

  const login = useCallback((email, password) => authApi.login({ email, password }).then(startSession), [startSession]);
  const adminLogin = useCallback(
    (email, password) => authApi.adminLogin({ email, password }).then(startSession),
    [startSession],
  );
  const register = useCallback((body) => authApi.register(body).then(startSession), [startSession]);
  const partnerRegister = useCallback((body) => authApi.partnerRegister(body).then(startSession), [startSession]);

  /** Staff login (store manager / delivery partner): rejects accounts that do not have the role. */
  const roleLogin = useCallback(async (email, password, role, message) => {
    const auth = await authApi.login({ email, password });
    if (!auth.user?.roles?.includes(role)) {
      const err = new Error(message);
      err.response = { data: { message } };
      throw err;
    }
    return startSession(auth);
  }, [startSession]);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      setUser,
      initializing,
      isAuthenticated: !!user,
      isAdmin: !!user?.roles?.includes('ROLE_ADMIN'),
      isStoreManager: !!user?.roles?.includes('ROLE_STORE_MANAGER'),
      isPartner: !!user?.roles?.includes('ROLE_DELIVERY_PARTNER'),
      login,
      adminLogin,
      roleLogin,
      register,
      partnerRegister,
      logout,
    }),
    [user, initializing, login, adminLogin, roleLogin, register, partnerRegister, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
