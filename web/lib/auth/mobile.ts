import { NextResponse } from "next/server";
import type { SessionUser } from "@/modules/auth/dto";
import * as authService from "@/modules/auth/service";
import {
  SSO_TOKEN_FAILURE_MESSAGE,
  SSO_TOKEN_FAILURE_STATUS,
} from "@/modules/shared/constant/account/auth";

export type MobileUserResult =
  | { ok: true; user: SessionUser }
  | { ok: false; response: NextResponse };

// Route aplikasi HP (F21, F22): token SSO dari header, dicek ke SSO lewat service auth.
// Hasilnya akun PMB aktif dalam bentuk yang sama dengan sesi web, jadi service dipakai apa adanya.
export async function requireMobileUser(
  request: Request,
  headers: Headers,
): Promise<MobileUserResult> {
  const authorization = request.headers.get("Authorization") ?? "";
  const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1]?.trim() ?? "";
  if (!token) {
    const response = NextResponse.json(
      { error: SSO_TOKEN_FAILURE_MESSAGE.unauthorized },
      { status: SSO_TOKEN_FAILURE_STATUS.unauthorized, headers },
    );
    return { ok: false, response };
  }

  const access = await authService.findAccountBySsoToken(token);
  if (!access.ok) {
    const response = NextResponse.json(
      { error: SSO_TOKEN_FAILURE_MESSAGE[access.reason] },
      { status: SSO_TOKEN_FAILURE_STATUS[access.reason], headers },
    );
    return { ok: false, response };
  }

  const user: SessionUser = {
    id: access.admin.id,
    email: access.admin.email,
    role: access.admin.role,
  };
  return { ok: true, user };
}

// Balasan handler bersama (dibuat tanpa header CORS) diberi header CORS aplikasi.
export function withMobileHeaders(
  response: NextResponse,
  headers: Headers,
): NextResponse {
  headers.forEach((value, key) => response.headers.set(key, value));
  return response;
}
