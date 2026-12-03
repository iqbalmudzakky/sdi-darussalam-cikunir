import { NextResponse } from "next/server";
import * as authService from "@/modules/auth/service";
import { LoginRequestSchema } from "@/modules/auth/dto";
import { getClientIp } from "@/modules/shared/web/clientIp";
import {
  LOGIN_FAILURE_MESSAGE,
  LOGIN_FAILURE_STATUS,
  LOGIN_RATE_LIMIT_WINDOW_MINUTES,
} from "@/modules/shared/constant/account/auth";
import { setAuthCookies } from "@/lib/auth/cookies";

export async function POST(request: Request) {
  const body = await request.json();
  const parsed = LoginRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data tidak valid." },
      { status: 400 },
    );
  }

  try {
    const ipAddress = getClientIp(request);
    const result = await authService.login(parsed.data, ipAddress);
    if (!result.ok) {
      const retryAfterMinutes =
        result.retryAfterMinutes ?? LOGIN_RATE_LIMIT_WINDOW_MINUTES;
      const message =
        result.reason === "rate_limited"
          ? `Terlalu banyak percobaan. Coba lagi ${retryAfterMinutes} menit lagi.`
          : LOGIN_FAILURE_MESSAGE[result.reason];
      return NextResponse.json(
        { error: message },
        { status: LOGIN_FAILURE_STATUS[result.reason] },
      );
    }

    await setAuthCookies(result.tokens.accessToken, result.tokens.refreshToken);
    return NextResponse.json({
      email: result.tokens.user.email,
      role: result.tokens.user.role,
    });
  } catch (error) {
    console.error("POST /api/auth/login failed:", error);
    return NextResponse.json({ error: "Gagal masuk." }, { status: 500 });
  }
}
