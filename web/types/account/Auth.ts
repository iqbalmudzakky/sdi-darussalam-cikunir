import type { AdminRole } from "@/modules/shared/constant/account/role";

export type SessionInfo = {
  email: string | null;
  role: AdminRole;
};

export type SessionUser = {
  id: string;
  email: string | null;
  role: AdminRole;
};
