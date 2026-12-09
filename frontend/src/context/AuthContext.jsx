import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('rentease_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('rentease_token'));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('rentease_token')));

  const refreshProfile = useCallback(async () => {
    const currentToken = localStorage.getItem('rentease_token');
    if (!currentToken) {
      setLoading(false);
      return null;
    }
    try {
      const res = await api.get('/auth/profile');
      const profile = res.data.user;
      setUser(profile);
      localStorage.setItem('rentease_user', JSON.stringify(profile));
      return profile;
    } catch {
      localStorage.removeItem('rentease_token');
      localStorage.removeItem('rentease_user');
      setToken(null);
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const login = async (identifier, password, role) => {
    const res = await api.post('/auth/login', { identifier, password, role });
    const { token: newToken, user: newUser } = res.data;
    localStorage.setItem('rentease_token', newToken);
    localStorage.setItem('rentease_user', JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
    return newUser;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Ignore network errors during logout
    } finally {
      localStorage.removeItem('rentease_token');
      localStorage.removeItem('rentease_user');
      setToken(null);
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, logout, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
