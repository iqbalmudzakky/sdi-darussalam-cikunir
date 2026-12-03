import * as repository from "./repository";
import { withDbLogging } from "@/modules/db/errors";
import {
  signAccessToken,
  generateRefreshToken,
  hashRefreshToken,
  REFRESH_TOKEN_TTL_SECONDS,
} from "@/modules/crypto/tokens";
import * as ssoClient from "@/modules/sso/client";
import {
  LOGIN_RATE_LIMIT_MAX_PER_EMAIL,
  LOGIN_RATE_LIMIT_MAX_PER_IP,
  LOGIN_RATE_LIMIT_WINDOW_MINUTES,
  SSO_SIGN_IN_FAILURE_REASON,
} from "@/modules/shared/constant/account/auth";
import {
  SSO_REJECTED_USER_TYPES,
  SSO_STAFF_USER_TYPE,
} from "@/modules/shared/constant/account/sso";
import {
  ADMIN_ROLES,
  ROLE_PERMISSIONS,
  type AdminRole,
  type Permission,
} from "@/modules/shared/constant/account/role";
import type {
  AdminPatch,
  AdminSummary,
  CountLoginAttemptsInput,
  LoginRejection,
  NewAdmin,
  NewLoginAttempt,
  NewRefreshToken,
  SsoLink,
} from "./entity";
import type {
  LoginRequest,
  LoginResult,
  SessionUser,
  SsoTokenAccountResult,
  TokenPair,
} from "./dto";

export async function issueTokenPair(user: SessionUser): Promise<TokenPair> {
  const accessToken = await signAccessToken(user);
  const refreshToken = generateRefreshToken();
  const tokenHash = hashRefreshToken(refreshToken);
  const expiresAtMs = Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000;
  const expiresAt = new Date(expiresAtMs).toISOString();

  const newRefreshToken: NewRefreshToken = {
    user_id: user.id,
    token_hash: tokenHash,
    expires_at: expiresAt,
    revoked_at: null,
  };
  await withDbLogging("auth.insertRefreshToken", () =>
    repository.insertRefreshToken(newRefreshToken),
  );

  const tokenPair: TokenPair = {
    accessToken,
    refreshToken,
    user,
  };
  return tokenPair;
}

export async function login(
  input: LoginRequest,
  ipAddress: string,
): Promise<LoginResult> {
  try {
    const attempt: NewLoginAttempt = {
      email: input.identity.toLowerCase(),
      ip_address: ipAddress,
    };
    const countInput: CountLoginAttemptsInput = {
      email: attempt.email,
      ipAddress,
      windowMinutes: LOGIN_RATE_LIMIT_WINDOW_MINUTES,
    };
    const counts = await withDbLogging("auth.countRecentLoginAttempts", () =>
      repository.countRecentLoginAttempts(countInput),
    );
    if (
      counts.by_email >= LOGIN_RATE_LIMIT_MAX_PER_EMAIL ||
      counts.by_ip >= LOGIN_RATE_LIMIT_MAX_PER_IP
    ) {
      const rateLimited: LoginRejection = {
        reason: "rate_limited",
        attempt,
        retryAfterMinutes: LOGIN_RATE_LIMIT_WINDOW_MINUTES,
      };
      return rejectLogin(rateLimited);
    }

    const credentials: ssoClient.SsoCredentials = {
      identity: input.identity,
      password: input.password,
    };
    const signInResult = await ssoClient.signIn(credentials);
    if (!signInResult.ok) {
      const retryAfterSeconds = signInResult.retryAfterSeconds ?? 0;
      const retryAfterRawMinutes = retryAfterSeconds / 60;
      const retryAfterMinutes = Math.ceil(retryAfterRawMinutes) || null;
      const signInRejection: LoginRejection = {
        reason: SSO_SIGN_IN_FAILURE_REASON[signInResult.reason],
        attempt,
        retryAfterMinutes,
      };
      return rejectLogin(signInRejection);
    }

    const profileResult = await ssoClient.fetchProfile(signInResult.token);
    await ssoClient.signOut(signInResult.token);
    const isRejectedType =
      profileResult.ok &&
      SSO_REJECTED_USER_TYPES.includes(profileResult.profile.type);
    if (!profileResult.ok || isRejectedType) {
      const profileReason = profileResult.ok ? "invalid" : profileResult.reason;
      const profileRejection: LoginRejection = {
        reason: SSO_SIGN_IN_FAILURE_REASON[profileReason],
        attempt,
        retryAfterMinutes: null,
      };
      return rejectLogin(profileRejection);
    }

    const { profile } = profileResult;
    const admin = await findAccountForSsoUser(profile);
    if (!admin || admin.status !== "active") {
      console.warn(
        "auth.login: SSO user has no active PMB account",
        profile.id,
        profile.type,
      );
      const notRegistered: LoginRejection = {
        reason: "not_registered",
        attempt,
        retryAfterMinutes: null,
      };
      return rejectLogin(notRegistered);
    }

    await withDbLogging("auth.deleteLoginAttemptsForEmail", () =>
      repository.deleteLoginAttemptsForEmail(attempt.email),
    );
    const user: SessionUser = {
      id: admin.id,
      email: admin.email,
      role: admin.role,
    };
    const tokens = await issueTokenPair(user);
    const success: LoginResult = { ok: true, tokens };
    return success;
  } catch (error) {
    console.error("auth.login failed:", input.identity, error);
    throw error;
  }
}

export async function logout(refreshTokenValue: string): Promise<void> {
  try {
    const tokenHash = hashRefreshToken(refreshTokenValue);
    const existing = await withDbLogging("auth.findRefreshTokenByHash", () =>
      repository.findRefreshTokenByHash(tokenHash),
    );
    if (!existing) return;

    await withDbLogging("auth.revokeRefreshToken", () =>
      repository.revokeRefreshToken(existing.id),
    );
  } catch (error) {
    console.error("auth.logout failed:", error);
    throw error;
  }
}

export async function refreshSession(
  refreshTokenValue: string,
): Promise<TokenPair | null> {
  try {
    const tokenHash = hashRefreshToken(refreshTokenValue);
    const existing = await withDbLogging("auth.findRefreshTokenByHash", () =>
      repository.findRefreshTokenByHash(tokenHash),
    );

    if (!existing) return null;
    if (existing.revoked_at) return null;
    if (new Date(existing.expires_at).getTime() < Date.now()) return null;

    const admin = await withDbLogging("auth.findById", () =>
      repository.findById(existing.user_id),
    );
    if (!admin) return null;
    if (admin.status !== "active") return null;

    await withDbLogging("auth.revokeRefreshToken", () =>
      repository.revokeRefreshToken(existing.id),
    );
    if (admin.sso_user_id === null) return null;

    const staffResult =
      admin.role === "developer" ? null : await ssoClient.fetchStaff();
    const staff = staffResult?.ok
      ? staffResult.staff.find((person) => person.id === admin.sso_user_id)
      : undefined;
    if (staffResult?.ok && !staff?.active) return null;

    const user: SessionUser = {
      id: admin.id,
      email: admin.email,
      role: admin.role,
    };

    const tokens = await issueTokenPair(user);
    return tokens;
  } catch (error) {
    console.error("auth.refreshSession failed:", error);
    throw error;
  }
}

export async function findAccountBySsoToken(
  token: string,
): Promise<SsoTokenAccountResult> {
  try {
    const profileResult = await ssoClient.fetchProfileCached(token);
    if (!profileResult.ok) {
      const reason =
        profileResult.reason === "invalid" ? "unauthorized" : "sso_unavailable";
      const rejected: SsoTokenAccountResult = { ok: false, reason };
      return rejected;
    }

    const admin = await findAccountBySsoUserId(profileResult.profile.id);
    if (!admin || admin.status !== "active") {
      const forbidden: SsoTokenAccountResult = {
        ok: false,
        reason: "forbidden",
      };
      return forbidden;
    }

    const allowed: SsoTokenAccountResult = { ok: true, admin };
    return allowed;
  } catch (error) {
    console.error("auth.findAccountBySsoToken failed:", error);
    throw error;
  }
}

export async function findAccountBySsoUserId(
  ssoUserId: number,
): Promise<AdminSummary | null> {
  const admin = await withDbLogging("auth.findBySsoUserId", () =>
    repository.findBySsoUserId(ssoUserId),
  );
  return admin;
}

export async function findUnlinkedAccountByEmail(
  email: string,
): Promise<AdminSummary | null> {
  const admin = await withDbLogging("auth.findUnlinkedByEmail", () =>
    repository.findUnlinkedByEmail(email),
  );
  return admin;
}

export async function linkAccountToSso(link: SsoLink): Promise<AdminSummary> {
  const admin = await withDbLogging("auth.saveSsoLink", () =>
    repository.saveSsoLink(link),
  );
  return admin;
}

export async function findAccountById(
  id: string,
): Promise<AdminSummary | null> {
  const admin = await withDbLogging("auth.findById", () =>
    repository.findById(id),
  );
  return admin;
}

export async function listAccounts(): Promise<AdminSummary[]> {
  const admins = await withDbLogging("auth.listAdmins", () =>
    repository.listAdmins(),
  );
  return admins;
}

export async function createAccount(newAdmin: NewAdmin): Promise<AdminSummary> {
  const admin = await withDbLogging("auth.insertAdmin", () =>
    repository.insertAdmin(newAdmin),
  );
  return admin;
}

export async function updateAccount(
  id: string,
  patch: AdminPatch,
): Promise<AdminSummary> {
  const admin = await withDbLogging("auth.updateAdmin", () =>
    repository.updateAdmin(id, patch),
  );
  return admin;
}

export async function removeAccount(id: string): Promise<void> {
  await withDbLogging("auth.removeAdmin", () => repository.removeAdmin(id));
}

export function hasPermission(
  role: AdminRole,
  permission: Permission,
): boolean {
  const allowed = ROLE_PERMISSIONS[role].includes(permission);
  return allowed;
}

export function listPermissions(role: AdminRole): readonly Permission[] {
  const permissions = ROLE_PERMISSIONS[role];
  return permissions;
}

export async function countOtherActiveAccountManagers(
  excludeId: string,
): Promise<number> {
  const managerRoles = ADMIN_ROLES.filter((role) =>
    ROLE_PERMISSIONS[role].includes("assign_leader_roles"),
  );
  const count = await withDbLogging("auth.countActiveByRoles", () =>
    repository.countActiveByRoles(managerRoles, excludeId),
  );
  return count;
}

export async function revokeAllSessions(userId: string): Promise<void> {
  await withDbLogging("auth.revokeAllRefreshTokensForUser", () =>
    repository.revokeAllRefreshTokensForUser(userId),
  );
}

export async function cleanupStaleSessions(): Promise<{
  refreshTokensDeleted: number;
  loginAttemptsDeleted: number;
}> {
  try {
    const refreshTokensDeleted = await withDbLogging(
      "auth.deleteStaleRefreshTokens",
      () => repository.deleteStaleRefreshTokens(),
    );
    const loginAttemptsDeleted = await withDbLogging(
      "auth.deleteStaleLoginAttempts",
      () => repository.deleteStaleLoginAttempts(),
    );
    const result = { refreshTokensDeleted, loginAttemptsDeleted };
    return result;
  } catch (error) {
    console.error("auth.cleanupStaleSessions failed:", error);
    throw error;
  }
}

async function rejectLogin(rejection: LoginRejection): Promise<LoginResult> {
  if (rejection.reason === "invalid_credentials") {
    await withDbLogging("auth.insertLoginAttempt", () =>
      repository.insertLoginAttempt(rejection.attempt),
    );
  }
  const failure: LoginResult = {
    ok: false,
    reason: rejection.reason,
    retryAfterMinutes: rejection.retryAfterMinutes,
  };
  return failure;
}

async function findAccountForSsoUser(
  profile: ssoClient.SsoProfile,
): Promise<AdminSummary | null> {
  const isStaff = profile.type === SSO_STAFF_USER_TYPE;
  const staffResult = isStaff ? await ssoClient.fetchStaff() : null;
  const staff = staffResult?.ok
    ? staffResult.staff.find((person) => person.id === profile.id)
    : undefined;

  const linked = await findAccountBySsoUserId(profile.id);
  const unlinked =
    !linked && staff?.email
      ? await findUnlinkedAccountByEmail(staff.email)
      : null;
  const account = linked ?? unlinked;
  if (!account) return null;

  const email =
    staffResult?.ok === false ? account.email : (staff?.email ?? null);
  const isCurrent =
    account.sso_user_id === profile.id &&
    account.full_name === profile.name &&
    account.email === email;
  if (isCurrent) return account;

  const link: SsoLink = {
    id: account.id,
    ssoUserId: profile.id,
    fullName: profile.name,
    email,
  };
  return linkAccountToSso(link);
}
