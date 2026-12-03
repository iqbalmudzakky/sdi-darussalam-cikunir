import type { AdminRole } from "@/modules/shared/constant/account/role";

export type { AdminRole };
export type AdminStatus = "invited" | "active" | "deactivated";

export type AdminItem = {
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
  admins: AdminItem[];
  role_options: AdminRole[];
  can_manage: boolean;
  staff_options: StaffOption[];
  staff_unavailable: boolean;
};

export type AddAdminInput = {
  sso_user_id: number;
  role: AdminRole;
};

export type UpdateAdminInput = {
  role?: AdminRole;
  status?: "active" | "deactivated";
};
