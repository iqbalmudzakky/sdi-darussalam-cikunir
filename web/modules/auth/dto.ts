import { z } from "zod";
import type { AdminRole } from "@/modules/shared/constant/account/role";
import type {
  LoginFailureReason,
  SsoTokenFailure,
} from "@/modules/shared/constant/account/auth";
import type { AdminSummary } from "./entity";

export type { LoginFailureReason, SsoTokenFailure };

export const LoginRequestSchema = z.object({
  identity: z
    .string("Email atau username wajib diisi.")
    .trim()
    .min(1, "Email atau username wajib diisi."),
  password: z.string("Password wajib diisi.").min(1, "Password wajib diisi."),
});

export type LoginRequest = z.infer<typeof LoginRequestSchema>;

export type SessionUser = {
  id: string;
  email: string | null;
  role: AdminRole;
};

export type TokenPair = {
  accessToken: string;
  refreshToken: string;
  user: SessionUser;
};

export type LoginResult =
  | { ok: true; tokens: TokenPair }
  | {
      ok: false;
      reason: LoginFailureReason;
      retryAfterMinutes: number | null;
    };

export type SsoTokenAccountResult =
  { ok: true; admin: AdminSummary } | { ok: false; reason: SsoTokenFailure };
