import React, { createContext, useContext, useState, useEffect } from 'react';
import { User } from '../types';
import { api } from '../services/api';

interface AuthContextType {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, pass: string) => Promise<void>;
  register: (payload: any) => Promise<void>;
  logout: () => void;
  devLogin: (role: string) => Promise<void>;
  hasRole: (...roles: string[]) => boolean;
  canAccessAdmin: boolean;
  canEditIssues: boolean;
  canManageEvents: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem('cosmo_token'));
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    async function loadUser() {
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const res = await api.getMe();
        setUser(res.user);
      } catch (err) {
        console.error('Failed to load user session:', err);
        localStorage.removeItem('cosmo_token');
        setToken(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    }

    loadUser();
  }, [token]);

  const login = async (email: string, pass: string) => {
    const res = await api.login({ email, password: pass });
    localStorage.setItem('cosmo_token', res.token);
    setToken(res.token);
    setUser(res.user);
  };

  const register = async (payload: any) => {
    const res = await api.register(payload);
    localStorage.setItem('cosmo_token', res.token);
    setToken(res.token);
    setUser(res.user);
  };

  const logout = () => {
    localStorage.removeItem('cosmo_token');
    setToken(null);
    setUser(null);
  };

  const devLogin = async (role: string) => {
    const res = await api.devLogin(role);
    localStorage.setItem('cosmo_token', res.token);
    setToken(res.token);
    setUser(res.user);
  };

  const hasRole = (...roles: string[]) => {
    if (!user) return false;
    return user.roles.some((r) => roles.includes(r) || r === 'super_admin');
  };

  const canAccessAdmin = hasRole('super_admin', 'admin', 'faculty_coordinator', 'editor');
  const canEditIssues = hasRole('super_admin', 'admin', 'editor');
  const canManageEvents = hasRole('super_admin', 'admin', 'faculty_coordinator');

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        login,
        register,
        logout,
        devLogin,
        hasRole,
        canAccessAdmin,
        canEditIssues,
        canManageEvents,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
