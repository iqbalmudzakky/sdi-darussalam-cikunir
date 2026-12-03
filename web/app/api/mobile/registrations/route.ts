import { NextResponse } from "next/server";
import { requireMobileUser } from "@/lib/auth/mobile";
import { parseListRegistrationsQuery } from "@/modules/registration-admin/dto";
import * as registrationAdminService from "@/modules/registration-admin/service";
import { buildMobileCorsHeaders } from "@/modules/shared/web/mobileCors";

export async function OPTIONS(request: Request) {
  const headers = buildMobileCorsHeaders(request);
  return new NextResponse(null, { status: 204, headers });
}

// Daftar pendaftar untuk aplikasi HP (F22): query sama dengan dashboard, termasuk scope=mine.
export async function GET(request: Request) {
  const headers = buildMobileCorsHeaders(request);
  const searchParams = new URL(request.url).searchParams;
  const parsed = parseListRegistrationsQuery(searchParams);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Query tidak valid." },
      { status: 400, headers },
    );
  }

  try {
    const access = await requireMobileUser(request, headers);
    if (!access.ok) return access.response;

    const registrations = await registrationAdminService.listRegistrations(
      parsed.data,
      access.user,
    );
    return NextResponse.json(registrations, { headers });
  } catch (error) {
    console.error("GET /api/mobile/registrations failed:", error);
    return NextResponse.json(
      { error: "Gagal memuat daftar pendaftar." },
      { status: 500, headers },
    );
  }
}
