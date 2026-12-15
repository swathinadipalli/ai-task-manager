import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../api';
import { setUnauthorizedHandler, tokenStore } from '../api/http';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // 'loading' while we check a stored token on first load, so protected
  // pages don't flash the login screen for already-signed-in users.
  const [status, setStatus] = useState(tokenStore.get() ? 'loading' : 'ready');

  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    if (!tokenStore.get()) return;
    authApi
      .me()
      .then(({ user }) => setUser(user))
      .catch(() => tokenStore.clear())
      .finally(() => setStatus('ready'));
  }, [logout]);

  const handleAuth = useCallback(({ user, token }) => {
    tokenStore.set(token);
    setUser(user);
  }, []);

  const login = useCallback(async (creds) => handleAuth(await authApi.login(creds)), [handleAuth]);
  const register = useCallback(async (data) => handleAuth(await authApi.register(data)), [handleAuth]);

  const value = useMemo(
    () => ({ user, isLoading: status === 'loading', login, register, logout }),
    [user, status, login, register, logout]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
