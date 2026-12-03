import * as repository from "./repository";
import * as authService from "@/modules/auth/service";
import * as ssoClient from "@/modules/sso/client";
import { withDbLogging } from "@/modules/db/errors";
import {
  ADMIN_ROLES,
  LEADER_ROLES,
  ROLE_PERMISSIONS,
  type AdminRole,
} from "@/modules/shared/constant/account/role";
import type {
  AdminPatch,
  AdminSummary,
  NewAdmin,
  SsoLink,
} from "@/modules/auth/entity";
import type { SessionUser } from "@/modules/auth/dto";
import type {
  AddAdminInput,
  AddAdminResult,
  AdminListResponse,
  AdminMutationResult,
  AdminResponse,
  AdminTargetInput,
  StaffOption,
  UpdateAdminInput,
} from "./dto";

export function listAssignableRoles(actingRole: AdminRole): AdminRole[] {
  if (!ROLE_PERMISSIONS[actingRole].includes("manage_accounts")) return [];

  const permissions = ROLE_PERMISSIONS[actingRole];
  const canManageDeveloper = permissions.includes("manage_developer_accounts");
  const canAssignLeader = permissions.includes("assign_leader_roles");
  const roles = ADMIN_ROLES.filter(
    (role) =>
      (role !== "developer" || canManageDeveloper) &&
      (!LEADER_ROLES.includes(role) || canAssignLeader),
  );
  return roles;
}

export async function listAdmins(
  actingUser: SessionUser,
): Promise<AdminListResponse> {
  try {
    const admins = await authService.listAccounts();
    const canManage = authService.hasPermission(
      actingUser.role,
      "manage_accounts",
    );
    const staffResult = canManage ? await ssoClient.fetchStaff() : null;
    const linkedIdList = admins.map((admin) => admin.sso_user_id);
    const linkedIds = new Set(linkedIdList);
    const staffOptions = staffResult?.ok
      ? staffResult.staff
          .filter((person) => person.active && !linkedIds.has(person.id))
          .map((person) => {
            const option: StaffOption = {
              sso_user_id: person.id,
              name: person.name,
              email: person.email,
              role_label: person.roleLabels.join(", "),
            };
            return option;
          })
      : [];

    const response: AdminListResponse = {
      admins: admins
        .map((admin) => toAdminResponse(admin, actingUser))
        .sort((a, b) => Number(b.is_self) - Number(a.is_self)),
      role_options: listAssignableRoles(actingUser.role),
      can_manage: canManage,
      staff_options: staffOptions,
      staff_unavailable: staffResult?.ok === false,
    };
    return response;
  } catch (error) {
    console.error("admin.listAdmins failed:", error);
    throw error;
  }
}

export async function addAdmin(input: AddAdminInput): Promise<AddAdminResult> {
  const { actingUser, request } = input;
  try {
    const assignableRoles = listAssignableRoles(actingUser.role);
    if (!assignableRoles.includes(request.role)) {
      return {
        ok: false,
        reason: "forbidden_role",
        message: "Anda tidak bisa memberi peran ini.",
      };
    }

    const staffResult = await ssoClient.fetchStaff();
    if (!staffResult.ok) {
      return {
        ok: false,
        reason: "sso_unavailable",
        message: "Daftar guru gagal dimuat. Coba lagi.",
      };
    }
    const staff = staffResult.staff.find(
      (person) => person.id === request.sso_user_id && person.active,
    );
    if (!staff?.email) {
      return {
        ok: false,
        reason: "staff_not_found",
        message: "Guru/staf tidak ditemukan atau belum punya email di SSO.",
      };
    }

    const existing = await authService.findAccountBySsoUserId(staff.id);
    if (existing) {
      return {
        ok: false,
        reason: "already_exists",
        message: "Guru/staf ini sudah punya akun.",
      };
    }

    const unlinked = await authService.findUnlinkedAccountByEmail(staff.email);
    if (unlinked && !assignableRoles.includes(unlinked.role)) {
      return {
        ok: false,
        reason: "forbidden_role",
        message: "Anda tidak bisa mengatur akun dengan peran ini.",
      };
    }
    if (unlinked) {
      const link: SsoLink = {
        id: unlinked.id,
        ssoUserId: staff.id,
        fullName: staff.name,
        email: staff.email,
      };
      await authService.linkAccountToSso(link);
      const patch: AdminPatch = {
        role: request.role,
        status: "active",
      };
      const linked = await authService.updateAccount(unlinked.id, patch);
      const linkedResult: AddAdminResult = {
        ok: true,
        admin: toAdminResponse(linked, actingUser),
      };
      return linkedResult;
    }

    const newAdmin: NewAdmin = {
      email: staff.email,
      full_name: staff.name,
      role: request.role,
      sso_user_id: staff.id,
    };
    const admin = await authService.createAccount(newAdmin);
    const created: AddAdminResult = {
      ok: true,
      admin: toAdminResponse(admin, actingUser),
    };
    return created;
  } catch (error) {
    console.error("admin.addAdmin failed:", request.sso_user_id, error);
    throw error;
  }
}

export async function updateAdmin(
  input: UpdateAdminInput,
): Promise<AdminMutationResult> {
  const { actingUser, targetId, patch } = input;
  try {
    if (targetId === actingUser.id) {
      return {
        ok: false,
        reason: "self",
        message: "Tidak bisa mengubah status atau peran akun sendiri.",
      };
    }

    const target = await authService.findAccountById(targetId);
    if (!target) {
      return {
        ok: false,
        reason: "not_found",
        message: "Akun tidak ditemukan.",
      };
    }
    const assignableRoles = listAssignableRoles(actingUser.role);
    const allowedTarget = assignableRoles.includes(target.role);
    const allowedNextRole = !patch.role || assignableRoles.includes(patch.role);
    if (!allowedTarget || !allowedNextRole) {
      return {
        ok: false,
        reason: "forbidden_role",
        message: "Anda tidak bisa mengatur akun dengan peran ini.",
      };
    }

    const isActiveManager =
      target.status === "active" &&
      ROLE_PERMISSIONS[target.role].includes("assign_leader_roles");
    const nextRole = patch.role ?? target.role;
    const losesManagement =
      !ROLE_PERMISSIONS[nextRole].includes("assign_leader_roles") ||
      patch.status === "deactivated";
    const remainingManagers =
      isActiveManager && losesManagement
        ? await authService.countOtherActiveAccountManagers(targetId)
        : null;
    if (remainingManagers === 0) {
      return {
        ok: false,
        reason: "last_manager",
        message: "Tidak bisa mengubah kepsek atau admin aktif terakhir.",
      };
    }

    const updated = await authService.updateAccount(targetId, patch);
    if (patch.status === "deactivated") {
      await authService.revokeAllSessions(targetId);
    }
    const updatedResult: AdminMutationResult = {
      ok: true,
      admin: toAdminResponse(updated, actingUser),
    };
    return updatedResult;
  } catch (error) {
    console.error("admin.updateAdmin failed:", targetId, error);
    throw error;
  }
}

export async function deleteAdmin(
  input: AdminTargetInput,
): Promise<AdminMutationResult> {
  const { actingUser, targetId } = input;
  try {
    if (targetId === actingUser.id) {
      return {
        ok: false,
        reason: "self",
        message: "Tidak bisa menghapus akun sendiri.",
      };
    }

    const target = await authService.findAccountById(targetId);
    if (!target) {
      return {
        ok: false,
        reason: "not_found",
        message: "Akun tidak ditemukan.",
      };
    }

    const assignableRoles = listAssignableRoles(actingUser.role);
    if (!assignableRoles.includes(target.role)) {
      return {
        ok: false,
        reason: "forbidden_role",
        message: "Anda tidak bisa menghapus akun dengan peran ini.",
      };
    }

    const isActiveManager =
      target.status === "active" &&
      ROLE_PERMISSIONS[target.role].includes("assign_leader_roles");
    const remainingManagers = isActiveManager
      ? await authService.countOtherActiveAccountManagers(targetId)
      : null;
    if (remainingManagers === 0) {
      return {
        ok: false,
        reason: "last_manager",
        message: "Tidak bisa menghapus kepsek atau admin aktif terakhir.",
      };
    }

    await authService.removeAccount(targetId);
    const deletedResult: AdminMutationResult = {
      ok: true,
      admin: toAdminResponse(target, actingUser),
    };
    return deletedResult;
  } catch (error) {
    console.error("admin.deleteAdmin failed:", targetId, error);
    throw error;
  }
}

export async function cleanupStaleActionTokens(): Promise<number> {
  try {
    const deleted = await withDbLogging("admin.deleteStaleActionTokens", () =>
      repository.deleteStaleActionTokens(),
    );
    return deleted;
  } catch (error) {
    console.error("admin.cleanupStaleActionTokens failed:", error);
    throw error;
  }
}

function toAdminResponse(
  admin: AdminSummary,
  actingUser: SessionUser,
): AdminResponse {
  const isSelf = admin.id === actingUser.id;
  const canManage =
    !isSelf && listAssignableRoles(actingUser.role).includes(admin.role);
  const response: AdminResponse = {
    id: admin.id,
    email: admin.email,
    full_name: admin.full_name,
    role: admin.role,
    status: admin.status,
    created_at: admin.created_at,
    is_self: isSelf,
    can_manage: canManage,
  };
  return response;
}
