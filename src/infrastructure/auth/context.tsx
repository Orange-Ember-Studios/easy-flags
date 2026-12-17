import React, { createContext, useContext, useState, useEffect } from "react";
import { refreshAccessToken } from "./auth-fetch";

interface AuthContextType {
  user: any | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  refreshSession: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  isLoading: true,
  isAuthenticated: false,
  refreshSession: async () => false,
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const refreshSession = async (): Promise<boolean> => {
    try {
      const response = await fetch("/api/auth/me", { credentials: "include" });
      if (response.ok) {
        const body = (await response.json()) as { data?: unknown };
        setUser(body.data ?? null);
        setIsAuthenticated(true);
        return true;
      }
      if (response.status === 401) {
        const refreshed = await refreshAccessToken();
        if (refreshed.ok) {
          const retry = await fetch("/api/auth/me", { credentials: "include" });
          if (retry.ok) {
            const body = (await retry.json()) as { data?: unknown };
            setUser(body.data ?? null);
            setIsAuthenticated(true);
            return true;
          }
        }
      }
    } catch {
      setUser(null);
      setIsAuthenticated(false);
      return false;
    }
    setUser(null);
    setIsAuthenticated(false);
    return false;
  };

  useEffect(() => {
    refreshSession().finally(() => setIsLoading(false));
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, isLoading, isAuthenticated, refreshSession }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
