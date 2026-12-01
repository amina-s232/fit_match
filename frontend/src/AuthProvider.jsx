import { useCallback, useEffect, useMemo, useState } from "react";

import * as api from "./api";
import { AuthContext } from "./auth-context.js";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // If a token is saved, we are "loading" until the server confirms who it belongs to.
  const [loading, setLoading] = useState(() => Boolean(api.getToken()));

  const logout = useCallback(() => {
    api.setToken(null);
    setUser(null);
  }, []);

  // Let api.js log us out when any protected call comes back 401.
  useEffect(() => {
    api.onUnauthorized(logout);
    return () => api.onUnauthorized(null);
  }, [logout]);

  // On first load, restore the session from a saved token.
  useEffect(() => {
    if (!api.getToken()) return undefined;
    let cancelled = false;
    api
      .getMe()
      .then((me) => {
        if (!cancelled) setUser(me);
      })
      .catch(() => {
        // A 401 already logged us out. Other errors (server down) just leave us signed out.
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const signIn = useCallback(async (email, password) => {
    const token = await api.login(email, password);
    api.setToken(token);
    setUser(await api.getMe());
  }, []);

  const signUp = useCallback(
    async (email, password) => {
      await api.register(email, password);
      await signIn(email, password);
    },
    [signIn],
  );

  const value = useMemo(
    () => ({ user, loading, signIn, signUp, logout }),
    [user, loading, signIn, signUp, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
