import { NextResponse } from "next/server";
import { requireMobileUser, withMobileHeaders } from "@/lib/auth/mobile";
import * as registrationAdminService from "@/modules/registration-admin/service";
import { REGISTRATION_FAILURE } from "@/modules/shared/constant/admission/registration";
import { MOBILE_REGISTRATION_ACTIONS } from "@/modules/shared/constant/integration/mobile";
import { buildMobileCorsHeaders } from "@/modules/shared/web/mobileCors";
import { runRegistrationAction } from "@/app/api/registrations/[id]/actions";

type RouteContext = { params: Promise<{ id: string }> };

export async function OPTIONS(request: Request) {
  const headers = buildMobileCorsHeaders(request);
  return new NextResponse(null, { status: 204, headers });
}

// Detail pendaftar untuk aplikasi HP (F22). Hak tiap tombol ikut penanda can_* dari service.
export async function GET(request: Request, { params }: RouteContext) {
  const headers = buildMobileCorsHeaders(request);
  const { id } = await params;

  try {
    const access = await requireMobileUser(request, headers);
    if (!access.ok) return access.response;

    const registration = await registrationAdminService.getRegistrationDetail(
      id,
      access.user,
    );
    if (!registration) {
      const failure = REGISTRATION_FAILURE.not_found;
      return NextResponse.json(
        { error: failure.message },
        { status: failure.status, headers },
      );
    }
    return NextResponse.json(registration, { headers });
  } catch (error) {
    console.error(`GET /api/mobile/registrations/${id} failed:`, error);
    return NextResponse.json(
      { error: "Gagal memuat pendaftar." },
      { status: 500, headers },
    );
  }
}

// Aksi singkat dari HP saja; isian panjang (observasi, surat, ubah data) tetap di web.
export async function PATCH(request: Request, { params }: RouteContext) {
  const headers = buildMobileCorsHeaders(request);
  const { id } = await params;

  try {
    const access = await requireMobileUser(request, headers);
    if (!access.ok) return access.response;

    const body = await request.json();
    const action = String(body?.action ?? "");
    if (!MOBILE_REGISTRATION_ACTIONS.includes(action)) {
      return NextResponse.json(
        { error: "Aksi ini hanya bisa dilakukan di website PMB." },
        { status: 400, headers },
      );
    }

    const response = await runRegistrationAction({
      id,
      user: access.user,
      body,
    });
    return withMobileHeaders(response, headers);
  } catch (error) {
    console.error(`PATCH /api/mobile/registrations/${id} failed:`, error);
    return NextResponse.json(
      { error: "Gagal menyimpan perubahan." },
      { status: 500, headers },
    );
  }
}
