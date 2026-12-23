import { createContext, useContext, useEffect, useState, useCallback } from "react";
import client from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  // True after a deliberate sign-out (button or idle timeout). The route guard
  // reads it to redirect to login WITHOUT remembering the page: whoever signs
  // in next is not necessarily the person who was looking at it.
  const [signedOut, setSignedOut] = useState(false);

  useEffect(() => {
    let cancelled = false;

    client
      .get("/auth/me")
      .then((res) => {
        if (!cancelled) setUser(res.data.data);
      })
      .catch(() => {
        if (!cancelled) setUser(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (username, password) => {
    const res = await client.post("/auth/login", { username, password });
    setSignedOut(false);
    setUser(res.data.data);
    return res.data.data;
  }, []);

  const logout = useCallback(async () => {
    try {
      await client.post("/auth/logout");
    } finally {
      // Set before the user is cleared, so the guard that reacts to the
      // missing user already knows this was a sign-out.
      setSignedOut(true);
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, signedOut, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
