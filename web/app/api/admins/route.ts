import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/session";
import * as adminService from "@/modules/admin/service";
import { AddAdminRequestSchema, type AddAdminInput } from "@/modules/admin/dto";
import { ADD_ADMIN_FAILURE_STATUS } from "@/modules/shared/constant/account/auth";

export async function GET() {
  const user = await requirePermission("view_accounts");
  if (!user) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const admins = await adminService.listAdmins(user);
    return NextResponse.json(admins);
  } catch (error) {
    console.error("GET /api/admins failed:", error);
    return NextResponse.json(
      { error: "Gagal memuat daftar admin." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const user = await requirePermission("manage_accounts");
  if (!user) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = AddAdminRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data tidak valid." },
      { status: 400 },
    );
  }

  try {
    const addInput: AddAdminInput = {
      actingUser: user,
      request: parsed.data,
    };
    const result = await adminService.addAdmin(addInput);
    if (!result.ok) {
      const status = ADD_ADMIN_FAILURE_STATUS[result.reason];
      return NextResponse.json({ error: result.message }, { status });
    }
    return NextResponse.json(result.admin, { status: 201 });
  } catch (error) {
    console.error("POST /api/admins failed:", error);
    return NextResponse.json(
      { error: "Gagal menambah akun." },
      { status: 500 },
    );
  }
}
