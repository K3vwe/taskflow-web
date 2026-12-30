// Protected.tsx
"use client";

import { useAuth } from "./useAuth";

export default function Protected({ children }: { children: React.ReactNode }) {
  const {
  user,
  loading,
  sessionError,
  retrySession,
  logout,
  openLoginModal,
} = useAuth();

  if (loading) {
    return (
      <div className="col-span-12 md:col-span-9 flex items-center justify-center">
        <div className="text-center" role="status">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-(--primary) mx-auto" aria-hidden="true"></div>
          <p className="mt-2 text-(--foreground)/60">Loading your workspace...</p>
        </div>
      </div>
    );
  }

  if (sessionError) {
  return (
    <div className="col-span-12 md:col-span-9 flex flex-col items-center justify-center gap-4 px-6 text-center">
      <h2 className="text-lg font-semibold text-(--foreground)">
        Unable to connect
      </h2>

      <p
        role="alert"
        className="text-sm text-(--secondary)"
      >
        {sessionError}
      </p>

      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={retrySession}
          className="rounded-md bg-(--primary) px-4 py-2 text-sm text-white hover:bg-(--primary)/90"
        >
          Try again
        </button>

        <button
          type="button"
          onClick={logout}
          className="text-sm text-(--foreground) underline"
        >
          Sign out
        </button>
      </div>
    </div>
  );
}

  if (!user) {
    return (
      <div className="col-span-12 md:col-span-9 flex h-full flex-col items-center justify-center text-center text-(--secondary)">
        <div className="text-3xl mb-3" aria-hidden="true">🔐</div>
        
        <p className="text-sm font-medium text-(--foreground)">
          You&apos;re not signed in
        </p>
        
        <p className="text-xs mt-1 max-w-xs text-(--secondary)">
          Sign in to access your workspace and start managing your tasks
        </p>
        
        <button
          type="button"
          onClick={openLoginModal}
          className="mt-6 rounded-md bg-(--primary) px-4 py-2 text-white text-sm hover:bg-(--primary)/90 transition-colors"
        >
          Sign In / Sign Up
        </button>
      </div>
    );
  }

  return <>{children}</>;
} 