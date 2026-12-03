import { z } from "zod";
import type { SessionUser } from "@/modules/auth/dto";
import {
  ADMIN_ROLES,
  type AdminRole,
} from "@/modules/shared/constant/account/role";
import type { AddAdminFailure } from "@/modules/shared/constant/account/auth";

export type { AddAdminFailure };

export type AdminStatus = "invited" | "active" | "deactivated";

export const AddAdminRequestSchema = z.object({
  sso_user_id: z.number("Guru/staf wajib dipilih.").int().positive(),
  role: z.enum(ADMIN_ROLES, "Peran wajib dipilih."),
});

export type AddAdminRequest = z.infer<typeof AddAdminRequestSchema>;

export const UpdateAdminRequestSchema = z
  .object({
    role: z.enum(ADMIN_ROLES).optional(),
    status: z.enum(["active", "deactivated"]).optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "Tidak ada perubahan yang dikirim.",
  });

export type UpdateAdminRequest = z.infer<typeof UpdateAdminRequestSchema>;

export type AddAdminInput = {
  actingUser: SessionUser;
  request: AddAdminRequest;
};

export type AdminTargetInput = {
  actingUser: SessionUser;
  targetId: string;
};

export type UpdateAdminInput = AdminTargetInput & {
  patch: UpdateAdminRequest;
};

export type AdminResponse = {
  id: string;
  email: string | null;
  full_name: string;
  role: AdminRole;
  status: AdminStatus;
  created_at: string;
  is_self: boolean;
  can_manage: boolean;
};

export type StaffOption = {
  sso_user_id: number;
  name: string;
  email: string;
  role_label: string;
};

export type AdminListResponse = {
  admins: AdminResponse[];
  role_options: AdminRole[];
  can_manage: boolean;
  staff_options: StaffOption[];
  staff_unavailable: boolean;
};

export type AdminMutationFailure =
  "self" | "forbidden_role" | "last_manager" | "not_found";

export type AdminMutationResult =
  | { ok: true; admin: AdminResponse }
  | {
      ok: false;
      reason: AdminMutationFailure;
      message: string;
    };

export type AddAdminResult =
  | { ok: true; admin: AdminResponse }
  | {
      ok: false;
      reason: AddAdminFailure;
      message: string;
    };
