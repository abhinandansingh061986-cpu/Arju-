import React, { createContext, useCallback, useContext, useState } from 'react';
import { UserProfile } from '../types/store';

interface AuthContextValue {
  user: UserProfile | null;
  token: string | null;
  isAdmin: boolean;
  setSession: (token: string, user: UserProfile) => void;
  setAdminToken: (token: string) => void;
  refreshMe: () => Promise<void>;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  token: null,
  isAdmin: false,
  setSession: () => {},
  setAdminToken: () => {},
  refreshMe: async () => {},
  signOut: () => {},
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Held strictly in JS memory (never persisted in localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);

  const setSession = useCallback((newToken: string, newUser: UserProfile) => {
    setToken(newToken);
    setUser(newUser);
  }, []);

  const setAdminToken = useCallback((adminToken: string) => {
    setToken(adminToken);
    setUser({
      id: 'admin-root',
      full_name: 'Store Administrator',
      email: 'admin@lelojicake.local',
      mobile_number: '',
      role: 'admin',
      created_at: new Date().toISOString(),
    });
  }, []);

  const refreshMe = useCallback(async () => {
    if (!token) return;
    const res = await fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const data = await res.json();
      if (data.user) setUser(data.user);
    }
  }, [token]);

  const signOut = useCallback(() => {
    setToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAdmin: user?.role === 'admin',
        setSession,
        setAdminToken,
        refreshMe,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
