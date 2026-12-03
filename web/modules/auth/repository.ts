import { sql } from "@/modules/db/postgres";
import type {
  AdminPatch,
  AdminRole,
  AdminSummary,
  CountLoginAttemptsInput,
  LoginAttemptCounts,
  NewAdmin,
  NewLoginAttempt,
  NewRefreshToken,
  RefreshToken,
  SsoLink,
} from "./entity";

export async function findById(id: string): Promise<AdminSummary | null> {
  const rows = await sql.unsafe<AdminSummary[]>(
    `SELECT id, email, full_name, role, status, sso_user_id, created_at FROM admin_users WHERE id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

export async function findBySsoUserId(
  ssoUserId: number,
): Promise<AdminSummary | null> {
  const rows = await sql.unsafe<AdminSummary[]>(
    `SELECT id, email, full_name, role, status, sso_user_id, created_at FROM admin_users WHERE sso_user_id = $1`,
    [ssoUserId],
  );
  return rows[0] ?? null;
}

export async function findUnlinkedByEmail(
  email: string,
): Promise<AdminSummary | null> {
  const rows = await sql.unsafe<AdminSummary[]>(
    `SELECT id, email, full_name, role, status, sso_user_id, created_at FROM admin_users
     WHERE lower(email) = lower($1) AND sso_user_id IS NULL`,
    [email],
  );
  return rows[0] ?? null;
}

export async function saveSsoLink(link: SsoLink): Promise<AdminSummary> {
  const rows = await sql.unsafe<AdminSummary[]>(
    `UPDATE admin_users
     SET sso_user_id = $2,
         full_name = $3,
         email = CASE
           WHEN EXISTS (SELECT 1 FROM admin_users other WHERE other.email = $4 AND other.id <> $1)
           THEN email
           ELSE $4
         END,
         status = CASE WHEN status = 'invited' THEN 'active' ELSE status END,
         updated_at = now()
     WHERE id = $1
     RETURNING id, email, full_name, role, status, sso_user_id, created_at`,
    [link.id, link.ssoUserId, link.fullName, link.email],
  );
  return rows[0];
}

export async function insertRefreshToken(
  input: NewRefreshToken,
): Promise<RefreshToken> {
  const rows = await sql.unsafe<RefreshToken[]>(
    `INSERT INTO refresh_tokens (user_id, token_hash, expires_at, revoked_at)
     VALUES ($1, $2, $3, $4)
     RETURNING id, user_id, token_hash, expires_at, revoked_at, created_at`,
    [input.user_id, input.token_hash, input.expires_at, input.revoked_at],
  );
  return rows[0];
}

export async function findRefreshTokenByHash(
  tokenHash: string,
): Promise<RefreshToken | null> {
  const rows = await sql.unsafe<RefreshToken[]>(
    `SELECT id, user_id, token_hash, expires_at, revoked_at, created_at
     FROM refresh_tokens WHERE token_hash = $1`,
    [tokenHash],
  );
  return rows[0] ?? null;
}

export async function revokeRefreshToken(id: string): Promise<void> {
  await sql.unsafe(
    `UPDATE refresh_tokens SET revoked_at = now() WHERE id = $1`,
    [id],
  );
}

export async function revokeAllRefreshTokensForUser(
  userId: string,
): Promise<void> {
  await sql.unsafe(
    `UPDATE refresh_tokens SET revoked_at = now()
     WHERE user_id = $1 AND revoked_at IS NULL`,
    [userId],
  );
}

export async function listAdmins(): Promise<AdminSummary[]> {
  return sql.unsafe<AdminSummary[]>(
    `SELECT id, email, full_name, role, status, sso_user_id, created_at FROM admin_users ORDER BY created_at`,
  );
}

export async function insertAdmin(input: NewAdmin): Promise<AdminSummary> {
  const rows = await sql.unsafe<AdminSummary[]>(
    `INSERT INTO admin_users (email, full_name, role, status, sso_user_id)
     VALUES ($1, $2, $3, 'active', $4)
     RETURNING id, email, full_name, role, status, sso_user_id, created_at`,
    [input.email, input.full_name, input.role, input.sso_user_id],
  );
  return rows[0];
}

export async function updateAdmin(
  id: string,
  patch: AdminPatch,
): Promise<AdminSummary> {
  const rows = await sql.unsafe<AdminSummary[]>(
    `UPDATE admin_users
     SET role = COALESCE($1, role),
         status = COALESCE($2, status),
         updated_at = now()
     WHERE id = $3
     RETURNING id, email, full_name, role, status, sso_user_id, created_at`,
    [patch.role ?? null, patch.status ?? null, id],
  );
  return rows[0];
}

export async function removeAdmin(id: string): Promise<void> {
  await sql.unsafe(`DELETE FROM admin_users WHERE id = $1`, [id]);
}

export async function countActiveByRoles(
  roles: AdminRole[],
  excludeId: string,
): Promise<number> {
  const rows = await sql.unsafe<{ count: number }[]>(
    `SELECT COUNT(*)::int AS count FROM admin_users
     WHERE role = ANY($1) AND status = 'active' AND id != $2`,
    [roles, excludeId],
  );
  return rows[0].count;
}

export async function countRecentLoginAttempts(
  input: CountLoginAttemptsInput,
): Promise<LoginAttemptCounts> {
  const rows = await sql.unsafe<LoginAttemptCounts[]>(
    `SELECT COUNT(*) FILTER (WHERE email = $1)::int AS by_email,
            COUNT(*) FILTER (WHERE ip_address = $2)::int AS by_ip
     FROM login_attempts
     WHERE (email = $1 OR ip_address = $2)
       AND created_at > now() - ($3 || ' minutes')::interval`,
    [input.email, input.ipAddress, input.windowMinutes],
  );
  return rows[0];
}

export async function insertLoginAttempt(
  input: NewLoginAttempt,
): Promise<void> {
  await sql.unsafe(
    `INSERT INTO login_attempts (email, ip_address) VALUES ($1, $2)`,
    [input.email, input.ip_address],
  );
}

export async function deleteLoginAttemptsForEmail(
  email: string,
): Promise<void> {
  await sql.unsafe(`DELETE FROM login_attempts WHERE email = $1`, [email]);
}

export async function deleteStaleLoginAttempts(): Promise<number> {
  const result = await sql.unsafe(
    `DELETE FROM login_attempts WHERE created_at < now() - interval '24 hours'`,
  );
  return result.count;
}

export async function deleteStaleRefreshTokens(): Promise<number> {
  const result = await sql.unsafe(
    `DELETE FROM refresh_tokens
     WHERE expires_at < now()
        OR (revoked_at IS NOT NULL AND revoked_at < now() - interval '30 days')`,
  );
  return result.count;
}
