import type { User } from "@/types/user";

export interface LoginInput {
  username: string;
  password: string;
}

export interface SignupInput {
  fullname: string;
  username: string;
  email: string;
  password: string;
  profile_url?: string | null;
}

export interface AuthResponse {
  user: User;
  access_token: string;
  token_type: string;
}