import { NextResponse } from "next/server";
import * as authService from "@/modules/auth/service";
import * as registrationStatsService from "@/modules/registration-stats/service";
import { buildMobileCorsHeaders } from "@/modules/shared/web/mobileCors";
import {
  SSO_TOKEN_FAILURE_MESSAGE,
  SSO_TOKEN_FAILURE_STATUS,
} from "@/modules/shared/constant/account/auth";

export async function OPTIONS(request: Request) {
  const headers = buildMobileCorsHeaders(request);
  return new NextResponse(null, { status: 204, headers });
}

export async function GET(request: Request) {
  const headers = buildMobileCorsHeaders(request);
  const authorization = request.headers.get("Authorization") ?? "";
  const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1]?.trim() ?? "";
  if (!token) {
    return NextResponse.json(
      { error: SSO_TOKEN_FAILURE_MESSAGE.unauthorized },
      { status: SSO_TOKEN_FAILURE_STATUS.unauthorized, headers },
    );
  }

  try {
    const access = await authService.findAccountBySsoToken(token);
    if (!access.ok) {
      return NextResponse.json(
        { error: SSO_TOKEN_FAILURE_MESSAGE[access.reason] },
        { status: SSO_TOKEN_FAILURE_STATUS[access.reason], headers },
      );
    }

    const now = new Date();
    const summary = await registrationStatsService.getRegistrationSummary(now);
    return NextResponse.json(summary, { headers });
  } catch (error) {
    console.error("GET /api/mobile/registration-summary failed:", error);
    return NextResponse.json(
      { error: "Gagal memuat ringkasan pendaftar." },
      { status: 500, headers },
    );
  }
}
