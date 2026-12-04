import { NextResponse } from "next/server";
import { requirePermission, requireUser } from "@/lib/auth/session";
import * as registrationAdminService from "@/modules/registration-admin/service";
import * as registrationService from "@/modules/registration/service";
import { REGISTRATION_FAILURE } from "@/modules/shared/constant/admission/registration";
import { runRegistrationAction } from "./actions";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  try {
    const registration = await registrationAdminService.getRegistrationDetail(
      id,
      user,
    );
    if (!registration) {
      const failure = REGISTRATION_FAILURE.not_found;
      return NextResponse.json(
        { error: failure.message },
        { status: failure.status },
      );
    }
    return NextResponse.json(registration);
  } catch (error) {
    console.error(`GET /api/registrations/${id} failed:`, error);
    return NextResponse.json(
      { error: "Gagal memuat pendaftar." },
      { status: 500 },
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const body = await request.json();
  return runRegistrationAction({ id, user, body });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requirePermission("delete_registrations");
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  try {
    await registrationService.deleteRegistration(id);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error(`DELETE /api/registrations/${id} failed:`, error);
    return NextResponse.json(
      { error: "Gagal menghapus pendaftar." },
      { status: 500 },
    );
  }
}

