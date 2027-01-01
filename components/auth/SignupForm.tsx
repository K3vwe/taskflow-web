"use client";

import AuthForm from "./AuthForm";

export default function SignupForm({ closeModal }: { closeModal?: () => void }) {
  return <AuthForm mode="signup" closeModal={closeModal} />;
}
