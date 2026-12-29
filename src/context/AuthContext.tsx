import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  apiClient,
  setUnauthorizedHandler,
  StorageMode,
  UserPublic,
} from '../services/apiClient';

const GUEST_STORAGE_KEY = 'chemlab_guest_mode';

interface AuthContextValue {
  user: UserPublic | null;
  storageMode: StorageMode;
  isGuest: boolean;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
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
  const authEpochRef = useRef(0);

  const refreshSession = useCallback(async () => {
    const epoch = authEpochRef.current;
    try {
      let res = await apiClient.getMe();
      if (epoch !== authEpochRef.current) return;

      if (!res.user && res.needsRefresh) {
        try {
          res = await apiClient.refreshTokens();
        } catch {
          if (epoch !== authEpochRef.current) return;
          setUser(null);
          return;
        }
        if (epoch !== authEpochRef.current) return;
      }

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
      if (epoch !== authEpochRef.current) return;
      setUser(null);
    } finally {
      if (epoch === authEpochRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      authEpochRef.current += 1;
      setUser(null);
    });
    return () => {
      setUnauthorizedHandler(null);
    };
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiClient.login({ email, password });
    authEpochRef.current += 1;
    setUser(res.user);
    setStorageMode(res.storageMode);
    setIsGuest(false);
    setLoading(false);
    try {
      window.sessionStorage.removeItem(GUEST_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const register = useCallback(async (name: string, email: string, password: string) => {
    const res = await apiClient.register({ name, email, password });
    authEpochRef.current += 1;
    setUser(res.user);
    setStorageMode(res.storageMode);
    setIsGuest(false);
    setLoading(false);
    try {
      window.sessionStorage.removeItem(GUEST_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const logout = useCallback(async () => {
    authEpochRef.current += 1;
    try {
      await apiClient.logout();
    } finally {
      authEpochRef.current += 1;
      setUser(null);
      setIsGuest(false);
      setLoading(false);
      try {
        window.sessionStorage.removeItem(GUEST_STORAGE_KEY);
      } catch {
        // ignore
      }
    }
  }, []);

  const updateProfile = useCallback(async (name: string) => {
    const epoch = authEpochRef.current;
    const res = await apiClient.updateProfile(name);
    if (epoch !== authEpochRef.current) return;
    setUser(res.user);
    setStorageMode(res.storageMode);
  }, []);

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    await apiClient.changePassword(currentPassword, newPassword);
  }, []);

  const deleteAccount = useCallback(async (currentPassword: string) => {
    await apiClient.deleteAccount(currentPassword);
    authEpochRef.current += 1;
    setUser(null);
    setIsGuest(false);
    setLoading(false);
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

  const contextValue = useMemo<AuthContextValue>(
    () => ({
      user,
      storageMode,
      isGuest,
      loading,
      login,
      register,
      logout,
      updateProfile,
      changePassword,
      deleteAccount,
      enterGuestMode,
      refreshSession,
    }),
    [
      user,
      storageMode,
      isGuest,
      loading,
      login,
      register,
      logout,
      updateProfile,
      changePassword,
      deleteAccount,
      enterGuestMode,
      refreshSession,
    ]
  );

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
