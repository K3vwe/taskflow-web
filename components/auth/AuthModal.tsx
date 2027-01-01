"use client";

import { useEffect, useRef, useState } from "react";
import LoginForm from "./LoginForm";
import SignupForm from "./SignupForm";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function AuthModal({ isOpen, onClose }: AuthModalProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [signup, setSignup] = useState(false);

  useEffect(() => {
    const element = dialog.current;
    if (!isOpen || !element) return;
    element.showModal();
    return () => element.close();
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) dialog.current?.querySelector("input")?.focus();
  }, [isOpen, signup]);

  if (!isOpen) return null;

  return (
    <dialog
      ref={dialog}
      aria-label={signup ? "Sign Up" : "Sign In"}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="m-auto max-h-[90dvh] w-[92%] max-w-md overflow-y-auto rounded-xl bg-(--background) p-0 text-(--foreground) shadow-xl backdrop:bg-black/50"
    >
      <div className="p-6">
        {signup ? <SignupForm closeModal={onClose} /> : <LoginForm closeModal={onClose} />}
        <p className="mt-4 text-center text-sm">
          {signup ? "Already have an account?" : "Don’t have an account?"}{" "}
          <button type="button" className="font-semibold underline"
            onClick={() => setSignup(previous => !previous)}>
            {signup ? "Sign In" : "Sign Up"}
          </button>
        </p>
      </div>
    </dialog>
  );
}
