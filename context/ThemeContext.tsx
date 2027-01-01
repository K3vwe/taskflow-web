"use client";
import { createContext, useContext, type ReactNode } from "react";
import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/components/auth/useAuth";

const ThemeContext = createContext<ReturnType<typeof useTheme> | null>(null);
export function ThemeProvider({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const value = useTheme(user?.id ?? "guest", loading);
  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}
export function useThemeContext() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("Missing ThemeProvider");
  return value;
}
