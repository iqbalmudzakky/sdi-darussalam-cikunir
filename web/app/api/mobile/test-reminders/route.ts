import { NextResponse } from "next/server";
import { requireMobileUser } from "@/lib/auth/mobile";
import * as admissionTestService from "@/modules/admission-test/service";
import { buildMobileCorsHeaders } from "@/modules/shared/web/mobileCors";

export async function OPTIONS(request: Request) {
  const headers = buildMobileCorsHeaders(request);
  return new NextResponse(null, { status: 204, headers });
}

// Kartu "Jadwal hari ini & besok" dashboard untuk aplikasi HP (F22): yang belum diingatkan, tombol WA siap.
export async function GET(request: Request) {
  const headers = buildMobileCorsHeaders(request);

  try {
    const access = await requireMobileUser(request, headers);
    if (!access.ok) return access.response;

    const groups = await admissionTestService.listReminders();
    return NextResponse.json({ groups }, { headers });
  } catch (error) {
    console.error("GET /api/mobile/test-reminders failed:", error);
    return NextResponse.json(
      { error: "Gagal memuat jadwal tes." },
      { status: 500, headers },
    );
  }
}
