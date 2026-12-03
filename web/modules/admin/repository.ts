import { sql } from "@/modules/db/postgres";

export async function deleteStaleActionTokens(): Promise<number> {
  const result = await sql.unsafe(
    `DELETE FROM admin_action_tokens
     WHERE expires_at < now()
        OR (used_at IS NOT NULL AND used_at < now() - interval '30 days')`,
  );
  return result.count;
}
