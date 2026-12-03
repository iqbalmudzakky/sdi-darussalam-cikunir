"use client";

import { useEffect, useState } from "react";
import { Loader2, ShieldCheck, UserPlus } from "lucide-react";
import { AdminEmptyState } from "@/components/admin/shared/AdminEmptyState";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import { ReadOnlyChip } from "@/components/admin/shared/ReadOnlyChip";
import { Button } from "@/components/ui/form/button";
import { useToast } from "@/hooks/useToast";
import { AdminEditCard } from "./AdminEditCard";
import { AddAdminDialog } from "./AddAdminDialog";
import {
  listAdmins,
  addAdmin,
  updateAdmin,
  deleteAdmin,
} from "@/lib/api/account/admins";
import type {
  AddAdminInput,
  AdminItem,
  AdminRole,
  StaffOption,
  UpdateAdminInput,
} from "@/types/account/Admin";

export function AdminManagementView() {
  const toast = useToast();
  const [items, setItems] = useState<AdminItem[]>([]);
  const [roleOptions, setRoleOptions] = useState<AdminRole[]>([]);
  const [staffOptions, setStaffOptions] = useState<StaffOption[]>([]);
  const [staffUnavailable, setStaffUnavailable] = useState(false);
  const [canManage, setCanManage] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [isAddOpen, setIsAddOpen] = useState(false);

  useEffect(() => {
    loadAdmins();
  }, []);

  async function loadAdmins() {
    try {
      const data = await listAdmins();
      setItems(data.admins);
      setRoleOptions(data.role_options);
      setStaffOptions(data.staff_options);
      setStaffUnavailable(data.staff_unavailable);
      setCanManage(data.can_manage);
    } catch (error) {
      console.error("Failed to load admins:", error);
      setLoadError(true);
    } finally {
      setIsLoading(false);
    }
  }

  const NETWORK_ERROR = "Gagal terhubung ke server. Periksa koneksi Anda.";

  function openAddDialog() {
    if (staffUnavailable) {
      toast.error("Daftar guru gagal dimuat", "Coba refresh halaman.");
      return;
    }
    setIsAddOpen(true);
  }

  async function handleAdd(input: AddAdminInput) {
    try {
      const result = await addAdmin(input);
      if (result.ok) await loadAdmins();
      return result;
    } catch (error) {
      console.error("Failed to add admin:", error);
      return { ok: false as const, error: NETWORK_ERROR };
    }
  }

  async function handleUpdate(id: string, patch: UpdateAdminInput) {
    try {
      const result = await updateAdmin(id, patch);
      if (result.ok) {
        setItems((prev) =>
          prev.map((item) => (item.id === id ? result.admin : item)),
        );
      }
      return result;
    } catch (error) {
      console.error("Failed to update admin:", error);
      return { ok: false as const, error: NETWORK_ERROR };
    }
  }

  async function handleDelete(id: string) {
    try {
      const result = await deleteAdmin(id);
      if (result.ok) {
        setItems((prev) => prev.filter((item) => item.id !== id));
      }
      return result;
    } catch (error) {
      console.error("Failed to delete admin:", error);
      return { ok: false as const, error: NETWORK_ERROR };
    }
  }

  const isReady = !isLoading && !loadError;
  const addButton = (
    <Button type="button" onClick={openAddDialog}>
      <UserPlus />
      Tambah
    </Button>
  );
  const headerAction = canManage ? addButton : <ReadOnlyChip />;

  return (
    <div className="max-w-6xl mx-auto">
      <AdminPageHeader
        title="Akun"
        count={isReady ? items.length : undefined}
        action={isReady ? headerAction : undefined}
      />

      {isLoading && (
        <div className="flex min-h-[40vh] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
        </div>
      )}

      {loadError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-4">
          <p className="text-sm font-medium text-red-700">
            Gagal memuat daftar akun. Coba refresh halaman.
          </p>
        </div>
      )}

      {isReady && items.length === 0 && (
        <AdminEmptyState
          icon={ShieldCheck}
          title="Belum ada akun lain"
          action={canManage && addButton}
        />
      )}

      {isReady && items.length > 0 && (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => (
            <AdminEditCard
              key={item.id}
              item={item}
              roleOptions={roleOptions}
              onUpdate={handleUpdate}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      <AddAdminDialog
        open={isAddOpen}
        onOpenChange={setIsAddOpen}
        roleOptions={roleOptions}
        staffOptions={staffOptions}
        onSubmit={handleAdd}
      />
    </div>
  );
}
