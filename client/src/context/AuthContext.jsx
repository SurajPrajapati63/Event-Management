import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { authApi } from '../api/authApi';
import { registerUnauthorizedHandler } from '../api/client';

const AuthContext = createContext(null);
const SESSION_HINT_KEY = 'eh_has_session';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('eh_dark') === 'true');
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    localStorage.setItem('eh_dark', String(darkMode));
  }, [darkMode]);

  const refreshUser = useCallback(async ({ forceProbe = false } = {}) => {
    const hasHint = localStorage.getItem(SESSION_HINT_KEY) === '1';
    const isProtectedRoute =
      location.pathname.startsWith('/dashboard') || location.pathname.startsWith('/admin');

    if (!forceProbe && !hasHint && !isProtectedRoute) {
      setLoading(false);
      return null;
    }

    try {
      const org = await authApi.getMe();
      setUser(org);
      localStorage.setItem(SESSION_HINT_KEY, '1');
      return org;
    } catch {
      setUser(null);
      localStorage.removeItem(SESSION_HINT_KEY);
      return null;
    } finally {
      setLoading(false);
    }
  }, [location.pathname]);

  useEffect(() => {
    refreshUser();
    // Only probe once on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      setUser(null);
      localStorage.removeItem(SESSION_HINT_KEY);
      toast.error('Your session has expired. Please log in again.');
      navigate('/login?expired=1', { replace: true });
    });
  }, [navigate]);

  const login = async (credentials) => {
    const org = await authApi.login(credentials);
    setUser(org);
    localStorage.setItem(SESSION_HINT_KEY, '1');
    return org;
  };

  const register = async (formData) => {
    const org = await authApi.register(formData);
    setUser(org);
    localStorage.setItem(SESSION_HINT_KEY, '1');
    return org;
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } finally {
      setUser(null);
      localStorage.removeItem(SESSION_HINT_KEY);
      navigate('/login', { replace: true });
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        loading,
        login,
        register,
        logout,
        refreshUser,
        darkMode,
        toggleDarkMode: () => setDarkMode((d) => !d),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
