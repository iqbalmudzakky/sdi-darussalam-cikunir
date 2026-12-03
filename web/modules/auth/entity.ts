import type { AdminRole } from "@/modules/shared/constant/account/role";
import type { LoginFailureReason } from "@/modules/shared/constant/account/auth";

export type { AdminRole };

export type AdminStatus = "invited" | "active" | "deactivated";

export type AdminSummary = {
  id: string;
  email: string | null;
  full_name: string;
  role: AdminRole;
  status: AdminStatus;
  sso_user_id: number | null;
  created_at: string;
};

export type NewAdmin = {
  email: string;
  full_name: string;
  role: AdminRole;
  sso_user_id: number;
};

export type SsoLink = {
  id: string;
  ssoUserId: number;
  fullName: string;
  email: string | null;
};

export type AdminPatch = {
  role?: AdminRole;
  status?: AdminStatus;
};

export type RefreshToken = {
  id: string;
  user_id: string;
  token_hash: string;
  expires_at: string;
  revoked_at: string | null;
  created_at: string;
};

export type NewRefreshToken = Omit<RefreshToken, "id" | "created_at">;

export type NewLoginAttempt = {
  email: string;
  ip_address: string;
};

export type CountLoginAttemptsInput = {
  email: string;
  ipAddress: string;
  windowMinutes: number;
};

export type LoginAttemptCounts = {
  by_email: number;
  by_ip: number;
};

export type LoginRejection = {
  reason: LoginFailureReason;
  attempt: NewLoginAttempt;
  retryAfterMinutes: number | null;
};
