import { NextResponse } from "next/server";
import { requireMobileUser } from "@/lib/auth/mobile";
import * as registrationStatsService from "@/modules/registration-stats/service";
import { buildMobileCorsHeaders } from "@/modules/shared/web/mobileCors";

export async function OPTIONS(request: Request) {
  const headers = buildMobileCorsHeaders(request);
  return new NextResponse(null, { status: 204, headers });
}

export async function GET(request: Request) {
  const headers = buildMobileCorsHeaders(request);

  try {
    const access = await requireMobileUser(request, headers);
    if (!access.ok) return access.response;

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
