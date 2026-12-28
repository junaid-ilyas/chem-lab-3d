import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiClient, StorageMode, UserPublic } from '../services/apiClient';

const GUEST_STORAGE_KEY = 'chemlab_guest_mode';

interface AuthContextValue {
  user: UserPublic | null;
  storageMode: StorageMode;
  isGuest: boolean;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  updateProfile: (name: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  deleteAccount: (currentPassword: string) => Promise<void>;
  enterGuestMode: () => void;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserPublic | null>(null);
  const [storageMode, setStorageMode] = useState<StorageMode>('memory');
  const [isGuest, setIsGuest] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem(GUEST_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [loading, setLoading] = useState(true);

  const refreshSession = useCallback(async () => {
    try {
      const res = await apiClient.getMe();
      setUser(res.user);
      setStorageMode(res.storageMode);
      if (res.user) {
        setIsGuest(false);
        try {
          window.sessionStorage.removeItem(GUEST_STORAGE_KEY);
        } catch {
          // ignore storage errors
        }
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiClient.login({ email, password });
    setUser(res.user);
    setStorageMode(res.storageMode);
    setIsGuest(false);
    try {
      window.sessionStorage.removeItem(GUEST_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const register = useCallback(async (name: string, email: string, password: string) => {
    const res = await apiClient.register({ name, email, password });
    setUser(res.user);
    setStorageMode(res.storageMode);
    setIsGuest(false);
    try {
      window.sessionStorage.removeItem(GUEST_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiClient.logout();
    } finally {
      setUser(null);
      setIsGuest(false);
      try {
        window.sessionStorage.removeItem(GUEST_STORAGE_KEY);
      } catch {
        // ignore
      }
    }
  }, []);

  const logoutAll = useCallback(async () => {
    await apiClient.logoutAll();
    setUser(null);
    setIsGuest(false);
    try {
      window.sessionStorage.removeItem(GUEST_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const updateProfile = useCallback(async (name: string) => {
    const res = await apiClient.updateProfile(name);
    setUser(res.user);
    setStorageMode(res.storageMode);
  }, []);

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    await apiClient.changePassword(currentPassword, newPassword);
  }, []);

  const deleteAccount = useCallback(async (currentPassword: string) => {
    await apiClient.deleteAccount(currentPassword);
    setUser(null);
    setIsGuest(false);
    try {
      window.sessionStorage.removeItem(GUEST_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const enterGuestMode = useCallback(() => {
    setIsGuest(true);
    try {
      window.sessionStorage.setItem(GUEST_STORAGE_KEY, '1');
    } catch {
      // ignore
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        storageMode,
        isGuest,
        loading,
        login,
        register,
        logout,
        logoutAll,
        updateProfile,
        changePassword,
        deleteAccount,
        enterGuestMode,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
