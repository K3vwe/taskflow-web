"use client";

import {
  createContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
  type ReactNode,
} from "react";

import AuthModal from "./AuthModal";
import type { User } from "@/types/user";
import { authApi } from "@/lib/auth";
import { ApiError } from "@/lib/api";
import { onSessionExpired } from "@/lib/session";

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  loading: boolean;
  sessionError: string | null;
  retrySession: () => void;
  login: (userData: User, token: string) => void;
  logout: () => void;
  openLoginModal: () => void;
  closeLoginModal: () => void;
}

export const AuthContext =
  createContext<AuthContextType | null>(null);

function clearStoredSession() {
  localStorage.removeItem("user");
  localStorage.removeItem("token");
}

function getStoredUserId(): string | null {
  const storedUser = localStorage.getItem("user");

  if (!storedUser) return null;

  try {
    const parsed: unknown = JSON.parse(storedUser);

    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "id" in parsed &&
      typeof parsed.id === "string" &&
      parsed.id.trim()
    ) {
      return parsed.id;
    }
  } catch {
    return null;
  }

  return null;
}

export function AuthProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setModalOpen] = useState(false);
  const [sessionError, setSessionError] =
    useState<string | null>(null);

  const requestRef = useRef<AbortController | null>(null);

  // Clear authentication state
  const logout = useCallback(() => {
    requestRef.current?.abort();

    clearStoredSession();

    setUser(null);
    setLoading(false);
    setSessionError(null);
    setModalOpen(false);
  }, []);

  // Establish a new authenticated session
  const login = useCallback(
    (userData: User, token: string) => {
      requestRef.current?.abort();

      localStorage.setItem("user", JSON.stringify(userData));
      localStorage.setItem("token", token);

      setUser(userData);
      setSessionError(null);
      setLoading(false);
      setModalOpen(false);
    },
    []
  );

  // Verify the stored session with FastAPI
  const verifySession = useCallback(async () => {
    requestRef.current?.abort();

    const controller = new AbortController();
    requestRef.current = controller;

    const token = localStorage.getItem("token");
    const userId = getStoredUserId();

    if (!token || !userId) {
      logout();
      return;
    }

    setLoading(true);
setSessionError(null);

const timer = window.setTimeout(() => {
  if (
    controller.signal.aborted ||
    requestRef.current !== controller
  ) {
    return;
  }

  controller.abort();

  setUser(null);
  setSessionError(
    "Session verification timed out. Please try again."
  );
  setLoading(false);
}, 10000);

try {
      const currentUser = await authApi.getCurrentUser(
        userId,
        controller.signal
      );

      if (
        controller.signal.aborted ||
        localStorage.getItem("token") !== token
      ) {
        return;
      }

      setUser(currentUser);
      setModalOpen(false);
    } catch (error: unknown) {
      if (
        controller.signal.aborted ||
        localStorage.getItem("token") !== token
      ) {
        return;
      }

      if (
        error instanceof ApiError &&
        [401, 403, 404, 422].includes(error.status)
      ) {
        logout();
        return;
      }

      setUser(null);
      setSessionError(
        "Unable to verify your session. Please try again."
      );
    } finally {
  window.clearTimeout(timer);

  if (!controller.signal.aborted) {
    setLoading(false);
  }
}
  }, [logout]);

  // Restore the session and synchronize browser tabs
  useEffect(() => {
    let active = true;

    const restoreSession = async () => {
      await Promise.resolve();

      if (active) {
        await verifySession();
      }
    };

    void restoreSession();

    const handleStorageChange = (event: StorageEvent) => {
      if (event.storageArea !== localStorage) return;

      if (
        event.key === "token" ||
        event.key === "user" ||
        event.key === null
      ) {
        void verifySession();
      }
    };

    window.addEventListener("storage", handleStorageChange);

    const unsubscribe = onSessionExpired(logout);

    return () => {
      active = false;
      requestRef.current?.abort();

      window.removeEventListener(
        "storage",
        handleStorageChange
      );

      unsubscribe();
    };
  }, [verifySession, logout]);

  const retrySession = useCallback(() => {
    void verifySession();
  }, [verifySession]);

  const openLoginModal = useCallback(() => {
    setModalOpen(true);
  }, []);

  const closeLoginModal = useCallback(() => {
    setModalOpen(false);
  }, []);

  const authValue = useMemo<AuthContextType>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      loading,
      sessionError,
      retrySession,
      login,
      logout,
      openLoginModal,
      closeLoginModal,
    }),
    [
      user,
      loading,
      sessionError,
      retrySession,
      login,
      logout,
      openLoginModal,
      closeLoginModal,
    ]
  );

  return (
    <AuthContext.Provider value={authValue}>
      {children}

      {isModalOpen && (
        <AuthModal
          isOpen={isModalOpen}
          onClose={closeLoginModal}
        />
      )}
    </AuthContext.Provider>
  );
}