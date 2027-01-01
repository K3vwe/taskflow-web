"use client";

import AuthForm from "./AuthForm"

export default function LoginForm({ closeModal }: { closeModal?: () => void }) {
  return <AuthForm mode="login" closeModal={closeModal} />;
}
