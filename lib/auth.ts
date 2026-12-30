import { apiFetch } from "./api";
import type { User } from "@/types/user";
import type {
  LoginInput,
  SignupInput,
  AuthResponse,
} from "@/types/auth";

export const authApi = {
  async login(
    credentials: LoginInput,
    signal?: AbortSignal
  ): Promise<AuthResponse> {
    const body = new URLSearchParams();

    body.set("username", credentials.username);
    body.set("password", credentials.password);

    return apiFetch<AuthResponse>("/api/v1/auth/login", {
      method: "POST",
      body,
      auth: false,
      signal,
    });
  },

  async signup(
    input: SignupInput,
    signal?: AbortSignal
  ): Promise<AuthResponse> {
    return apiFetch<AuthResponse>("/api/v1/users/", {
      method: "POST",
      body: JSON.stringify(input),
      auth: false,
      signal,
    });
  },

  async getCurrentUser(
    userId: string,
    signal?: AbortSignal
  ): Promise<User> {
    return apiFetch<User>(
      `/api/v1/users/${encodeURIComponent(userId)}`,
      { signal }
    );
  },
};