"use client";

import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { ApiError } from "@/lib/api";
import { authApi } from "@/lib/auth";
import { validateSignupFields, type FieldErrors } from "@/utils/validators";
import AuthInput from "./AuthInput";
import { useAuth } from "./useAuth";

interface Props {
  mode: "login" | "signup";
  closeModal?: () => void;
}

export default function AuthForm({ mode, closeModal }: Props) {
  const signup = mode === "signup";
  const { login } = useAuth();
  const pending = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});

  // Closing or switching forms unmounts this instance before the next paint.
  useLayoutEffect(() => () => pending.current?.abort(), []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;

    const form = event.currentTarget;
    const fields = new FormData(form);
    const read = (name: string) => String(fields.get(name) ?? "");
    const username = read("username");
    const password = read("password");
    const registration = {
      fullname: read("fullname").trim(),
      email: read("email").trim(),
      username: username.trim(),
      password,
    };

    setMessage("");
    const issues: FieldErrors = signup ? validateSignupFields(registration) : {};
    if (!username.trim()) issues.username = "Enter your username.";
    if (!password) issues.password = "Enter your password.";
    setErrors(issues);

    const first = Object.keys(issues)[0];
    if (first) {
      setMessage("Check the highlighted fields.");
      const field = form.elements.namedItem(first);
      if (field instanceof HTMLInputElement) field.focus();
      return;
    }

    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    try {
      const result = signup
        ? await authApi.signup(registration, controller.signal)
        : await authApi.login({ username, password }, controller.signal);
      if (controller.signal.aborted) return;
      if (!result?.user?.id || !result.access_token) {
        setMessage("The server returned an incomplete session. Please try signing in.");
        return;
      }
      login(result.user, result.access_token);
    } catch (error) {
      if (controller.signal.aborted) return;
      if (error instanceof ApiError) {
        setMessage(error.detail);
      } else {
        setMessage(signup
          ? "We couldn't confirm registration. Try signing in before registering again."
          : "We couldn't sign you in. Check your connection and try again.");
      }
    } finally {
      if (!controller.signal.aborted) {
        pending.current = null;
        setBusy(false);
      }
    }
  }

  return (
    <form
      noValidate
      onSubmit={submit}
      aria-busy={busy}
      className="flex flex-col gap-4"
      onInput={(event) => {
        const input = event.target;
        if (input instanceof HTMLInputElement) {
          setErrors(previous => ({ ...previous, [input.name]: undefined }));
          setMessage("");
        }
      }}
    >
      <h2 className="text-xl font-semibold">{signup ? "Sign Up" : "Sign In"}</h2>
      {signup && (
        <AuthInput label="Full name" name="fullname" autoComplete="name"
          error={errors.fullname} required readOnly={busy} />
      )}
      <AuthInput label="Username" name="username" autoComplete="username"
        autoCapitalize="none" spellCheck={false} error={errors.username} required readOnly={busy} />
      {signup && (
        <AuthInput label="Email" name="email" type="email" autoComplete="email"
          error={errors.email} required readOnly={busy} />
      )}
      <AuthInput label={signup ? "Password (at least 8 characters)" : "Password"}
        name="password" type="password" required readOnly={busy}
        autoComplete={signup ? "new-password" : "current-password"} error={errors.password} />

      {message && <p role="alert" className="text-sm font-medium">{message}</p>}
      <div className="mt-2 flex justify-end gap-2">
        {closeModal && (
          <button type="button" className="rounded-md border px-4 py-2" onClick={closeModal}>
            Cancel
          </button>
        )}
        <button type="submit" disabled={busy}
          className="rounded-md bg-(--primary) px-4 py-2 text-white disabled:opacity-60">
          {signup ? (busy ? "Signing up…" : "Sign Up") : (busy ? "Signing in…" : "Sign In")}
        </button>
      </div>
    </form>
  );
}
