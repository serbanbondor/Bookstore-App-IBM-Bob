import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    api.me()
      .then((r) => active && setUser(r.user))
      .catch(() => active && setUser(null))
      .finally(() => active && setReady(true));
    return () => { active = false; };
  }, []);

  const login = useCallback(async (email, password) => {
    const r = await api.login({ email, password });
    setUser(r.user);
  }, []);
  const register = useCallback(async (name, email, password) => {
    const r = await api.register({ name, email, password });
    setUser(r.user);
  }, []);
  const logout = useCallback(async () => {
    await api.logout().catch(() => {});
    setUser(null);
  }, []);
  const refreshUser = useCallback(async () => {
    const r = await api.me().catch(() => null);
    setUser(r?.user ?? null);
  }, []);

  const value = useMemo(() => ({ user, ready, login, register, logout, refreshUser }), [user, ready, login, register, logout, refreshUser]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
