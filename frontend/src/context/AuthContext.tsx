import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { api } from "../api/client";

export type User = {
  id: string;
  fullName: string;
  email: string;
  role: "learner" | "instructor" | "admin";
};

type AuthContextValue = {
  user: User | null;
  token: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (fullName: string, email: string, password: string) => Promise<void>;
  logout: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    const raw = localStorage.getItem("seminar_user");
    return raw ? JSON.parse(raw) : null;
  });
  const [token, setToken] = useState<string | null>(() => localStorage.getItem("seminar_token"));

  useEffect(() => {
    if (!token) return;
    api.get("/auth/me").then((response) => setUser(response.data.user)).catch(() => logout());
  }, [token]);

  async function login(email: string, password: string) {
    const response = await api.post("/auth/login", { email, password });
    localStorage.setItem("seminar_token", response.data.token);
    localStorage.setItem("seminar_user", JSON.stringify(response.data.user));
    setToken(response.data.token);
    setUser(response.data.user);
  }

  async function register(fullName: string, email: string, password: string) {
    const response = await api.post("/auth/register", { fullName, email, password });
    localStorage.setItem("seminar_token", response.data.token);
    localStorage.setItem("seminar_user", JSON.stringify(response.data.user));
    setToken(response.data.token);
    setUser(response.data.user);
  }

  function logout() {
    localStorage.removeItem("seminar_token");
    localStorage.removeItem("seminar_user");
    setToken(null);
    setUser(null);
  }

  const value = useMemo(() => ({ user, token, login, register, logout }), [user, token]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}
