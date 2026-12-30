"use client";
import { useAuth } from "@/components/auth/useAuth";
export default function AccountSettings() {
  const { user, logout } = useAuth();
  if (!user) return null;
  return (
    <>
      <dl>
        {[
          ["Full name", user.fullname],
          ["Username", user.username],
          ["Email", user.email],
        ].map(([field, value]) => (
          <div className="border-t border-(--line) py-4" key={field}>
            <dt className="text-sm text-(--secondary)">{field}</dt>
            <dd className="mt-1 break-all font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      <button
        type="button"
        className="rounded-lg border border-(--line) px-4 py-2 text-sm font-medium"
        onClick={logout}
      >
        Sign out
      </button>
    </>
  );
}
