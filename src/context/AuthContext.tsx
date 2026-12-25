import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api, {
  TOKEN_STORAGE_KEY,
  USER_STORAGE_KEY,
  setMemoryToken,
  onUnauthorized,
} from '../services/api/client';
import { initApiBaseUrl } from '../config/api';
import { ErpUser, PermissionEntry } from '../types/erp';

interface AuthContextValue {
  user: ErpUser | null;
  permissions: PermissionEntry[];
  loading: boolean;
  login: (emailOrMobile: string, password: string) => Promise<{ success: boolean; user?: ErpUser; message?: string }>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  hasPermission: (moduleCode: string, action?: 'view' | 'create' | 'edit' | 'delete' | 'approve') => boolean;
  isDriver: boolean;
  isSuperAdmin: boolean;
  isEmployee: boolean;
  isCha: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function normalizeUser(raw: any): ErpUser {
  const role = raw?.role || raw?.role_name || '';
  return {
    ...raw,
    role,
    role_name: role,
    roleDisplay: raw?.roleDisplay || raw?.role_display || role,
    role_display: raw?.roleDisplay || raw?.role_display || role,
  };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<ErpUser | null>(null);
  const [permissions, setPermissions] = useState<PermissionEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchProfile = useCallback(async () => {
    try {
      const res = await api.get('/auth/me');
      const rawUser = res.data?.user || res.data?.data?.user;
      const rawPerms = res.data?.permissions || res.data?.data?.permissions || [];
      if (res.data?.success && rawUser) {
        const normalized = normalizeUser(rawUser);
        setUser(normalized);
        setPermissions(rawPerms);
        await AsyncStorage.setItem(USER_STORAGE_KEY, JSON.stringify(normalized));
      } else {
        setUser(null);
        setPermissions([]);
      }
    } catch {
      setMemoryToken(null);
      setUser(null);
      setPermissions([]);
      try {
        await AsyncStorage.removeItem(TOKEN_STORAGE_KEY);
        await AsyncStorage.removeItem(USER_STORAGE_KEY);
      } catch {
        // ignore
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      await initApiBaseUrl();
      const token = await AsyncStorage.getItem(TOKEN_STORAGE_KEY);
      if (!mounted) return;
      if (token) {
        setMemoryToken(token);
        await fetchProfile();
      } else {
        setLoading(false);
      }
    })();

    const unsub = onUnauthorized(() => {
      setUser(null);
      setPermissions([]);
    });

    return () => {
      mounted = false;
      unsub();
    };
  }, [fetchProfile]);

  const login = async (emailOrMobile: string, password: string) => {
    try {
      const res = await api.post('/auth/login', { emailOrMobile, password });
      const token = res.data?.token || res.data?.data?.token;
      const rawUser = res.data?.user || res.data?.data?.user;
      if (res.data?.success && token && rawUser) {
        const normalized = normalizeUser(rawUser);
        setMemoryToken(token);
        await AsyncStorage.setItem(TOKEN_STORAGE_KEY, token);
        await AsyncStorage.setItem(USER_STORAGE_KEY, JSON.stringify(normalized));
        setUser(normalized);
        // Fetch permissions matrix from /auth/me just like Web frontend
        await fetchProfile();
        return { success: true, user: normalized };
      }
      return { success: false, message: res.data?.message || 'Login failed' };
    } catch (err: any) {
      return {
        success: false,
        message: err?.response?.data?.message || err?.message || 'Login failed. Check network or credentials.',
      };
    }
  };

  const logout = async () => {
    setMemoryToken(null);
    setUser(null);
    setPermissions([]);
    try {
      await AsyncStorage.removeItem(TOKEN_STORAGE_KEY);
      await AsyncStorage.removeItem(USER_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const hasPermission = useCallback(
    (moduleCode: string, action: 'view' | 'create' | 'edit' | 'delete' | 'approve' = 'view'): boolean => {
      if (!user) return false;
      const role = user.role || user.role_name;
      if (role === 'super_admin') return true;
      const perm = permissions.find((p) => (p.code || p.module_code) === moduleCode);
      if (!perm) return false;
      const key = `can_${action}` as keyof PermissionEntry;
      return Boolean(perm[key]);
    },
    [user, permissions],
  );

  const effectiveRole = user?.role || user?.role_name;
  const isDriver = effectiveRole === 'driver';
  const isSuperAdmin = effectiveRole === 'super_admin';
  const isCha = effectiveRole === 'cha_user' || Boolean(user?.cha_id);
  const isEmployee = effectiveRole === 'employee' && !isCha;

  return (
    <AuthContext.Provider
      value={{
        user,
        permissions,
        loading,
        login,
        logout,
        refreshProfile: fetchProfile,
        hasPermission,
        isDriver,
        isSuperAdmin,
        isEmployee,
        isCha,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
