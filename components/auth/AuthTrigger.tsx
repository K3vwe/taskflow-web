"use client";

import type { ComponentType, ReactElement } from "react";
import { LogIn, LogOut } from "lucide-react";
import { useAuth } from "./useAuth";

interface Props {
  beforeAction?: () => void;
  SidebarItem: ComponentType<{
    label: string;
    icon: ReactElement;
    onClick: () => void;
  }>;
}

export default function AuthTrigger({ SidebarItem, beforeAction }: Props) {
  const { isAuthenticated, logout, openLoginModal } = useAuth();
  return (
    <SidebarItem
      label={isAuthenticated ? "Logout" : "Sign In / Sign Up"}
      icon={isAuthenticated ? <LogOut size={16} /> : <LogIn size={16} />}
      onClick={() => {
        beforeAction?.();
        if (isAuthenticated) logout();
        else openLoginModal();
      }}
    />
  );
}
