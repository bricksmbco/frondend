import React, { createContext, useState, useCallback, useEffect } from 'react';
import { authApi } from '../services/api';

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('authToken'));

  // Load user on mount
  useEffect(() => {
    const loadUser = async () => {
      if (token) {
        try {
          const response = await authApi.getCurrentUser();
          // /auth/me returns { userId, employeeName, ... } — normalize to the
          // same shape as login ({ id, name, ... }) so user.id works after a
          // refresh, not just right after logging in.
          const d = response.data.data;
          setUser({
            id: d.userId,
            username: d.username,
            name: d.employeeName,
            employeeId: d.employeeId,
            employeeCode: d.employeeCode,
            roles: d.roles,
            entitlements: d.entitlements,
          });
          setError(null);
        } catch (err) {
          localStorage.removeItem('authToken');
          setToken(null);
          setError(err.response?.data?.message || 'Failed to load user');
        }
      }
      setLoading(false);
    };

    loadUser();
  }, [token]);

  const login = useCallback(async (username, password) => {
    setLoading(true);
    setError(null);
    try {
      const response = await authApi.login(username, password);
      const { accessToken, userId, username: uname, employeeName, roles, entitlements } = response.data.data;

      localStorage.setItem('authToken', accessToken);
      setToken(accessToken);
      setUser({
        id: userId,
        username: uname,
        name: employeeName,
        roles,
        entitlements,
      });
      return true;
    } catch (err) {
      const message = err.response?.data?.message || 'Login failed';
      setError(message);
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('authToken');
    setToken(null);
    setUser(null);
  }, []);

  const hasEntitlement = useCallback((entitlement) => {
    return user?.entitlements?.includes(entitlement) || false;
  }, [user]);

  const hasRole = useCallback((role) => {
    return user?.roles?.includes(role) || false;
  }, [user]);

  const value = {
    user,
    loading,
    error,
    token,
    login,
    logout,
    hasEntitlement,
    hasRole,
    isAuthenticated: !!token,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// Hook to use auth context
export const useAuth = () => {
  const context = React.useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};
