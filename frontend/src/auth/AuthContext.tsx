import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import axios from "axios";
import {
  apiClient,
  getApiErrorMessage,
  TOKEN_STORAGE_KEY,
} from "../api/client";
import { useToast } from "../components/ToastProvider";

export interface AuthUser {
  id: number;
  email: string;
  created_at: string;
}

interface AuthResponse {
  access_token: string;
  token_type: string;
  user: AuthUser;
}

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { notify } = useToast();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const logout = useCallback(() => {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    setUser(null);
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => setUser(null);
    window.addEventListener("salesgenie:unauthorized", handleUnauthorized);
    const token = window.localStorage.getItem(TOKEN_STORAGE_KEY);

    if (!token) {
      setIsLoading(false);
    } else {
      apiClient
        .get<AuthUser>("/api/auth/me")
        .then(({ data }) => setUser(data))
        .catch((error: unknown) => {
          if (!(axios.isAxiosError(error) && error.response?.status === 401)) {
            notify(`Could not verify your session: ${getApiErrorMessage(error)}`);
          }
          setUser(null);
        })
        .finally(() => setIsLoading(false));
    }

    return () =>
      window.removeEventListener(
        "salesgenie:unauthorized",
        handleUnauthorized,
      );
  }, [notify]);

  const authenticate = useCallback(
    async (path: "login" | "register", email: string, password: string) => {
      const { data } = await apiClient.post<AuthResponse>(
        `/api/auth/${path}`,
        { email, password },
      );
      window.localStorage.setItem(TOKEN_STORAGE_KEY, data.access_token);
      setUser(data.user);
    },
    [],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      login: (email, password) => authenticate("login", email, password),
      register: (email, password) =>
        authenticate("register", email, password),
      logout,
    }),
    [authenticate, isLoading, logout, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
