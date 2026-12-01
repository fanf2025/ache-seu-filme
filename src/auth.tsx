import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { api, ApiError, backendReady, loadToken, setToken } from './backend';

export type User = { id: number; username: string; email: string; is_admin?: boolean };

type AuthState = {
  user: User | null;
  loading: boolean;
  signIn: (login: string, password: string) => Promise<void>;
  signUp: (email: string, username: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: (password: string) => Promise<void>;
};

const Ctx = createContext<AuthState | null>(null);

export const USERNAME_RE = /^[a-zA-Z0-9_.]{3,30}$/;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(backendReady);

  useEffect(() => {
    if (!backendReady) return;
    (async () => {
      const t = await loadToken();
      if (t) {
        try {
          const { user } = await api<{ user: User }>('/me');
          setUser(user);
        } catch (e) {
          if (e instanceof ApiError && e.status === 401) await setToken(null);
        }
      }
      setLoading(false);
    })();
  }, []);

  const value: AuthState = {
    user,
    loading,
    async signIn(login, password) {
      const r = await api<{ token: string; user: User }>('/auth/login', {
        method: 'POST',
        body: { login: login.trim(), password },
      });
      await setToken(r.token);
      setUser(r.user);
    },
    async signUp(email, username, password) {
      if (!USERNAME_RE.test(username.trim())) {
        throw new Error('O nome de usuário precisa ter de 3 a 30 letras, números, "_" ou ".".');
      }
      const r = await api<{ token: string; user: User }>('/auth/signup', {
        method: 'POST',
        body: { email: email.trim(), username: username.trim(), password },
      });
      await setToken(r.token);
      setUser(r.user);
    },
    async deleteAccount(password) {
      await api('/me/delete', { method: 'POST', body: { password } });
      await setToken(null);
      setUser(null);
    },
    async signOut() {
      await api('/auth/logout', { method: 'POST' }).catch(() => undefined);
      await setToken(null);
      setUser(null);
    },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth fora do AuthProvider');
  return v;
}
