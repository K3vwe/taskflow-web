import type { SignupInput } from "@/types/auth";

export type SignupData = Pick<SignupInput, "fullname" | "username" | "email" | "password">;
export type FieldErrors = Partial<Record<keyof SignupData, string>>;

export function validateSignupFields(data: SignupData): FieldErrors {
  const errors: FieldErrors = {};
  if (!data.fullname.trim() || Array.from(data.fullname.trim()).length > 50) {
    errors.fullname = "Enter a name of up to 50 characters.";
  }
  if (!data.username.trim() || Array.from(data.username.trim()).length > 50) {
    errors.username = "Enter a username of up to 50 characters.";
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())) {
    errors.email = "Enter a valid email address.";
  }
  if (Array.from(data.password).length < 8) {
    errors.password = "Use at least 8 characters.";
  }
  return errors;
}
