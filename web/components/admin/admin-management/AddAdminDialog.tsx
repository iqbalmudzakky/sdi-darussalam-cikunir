"use client";

import { useState } from "react";
import { cva } from "class-variance-authority";
import { Check, UserPlus } from "lucide-react";
import { SearchSelectField } from "@/components/sections/RegistrationForm/fields";
import { Button } from "@/components/ui/form/button";
import { Label } from "@/components/ui/form/label";
import type { SearchSelectOption } from "@/components/ui/form/search-select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/overlay/dialog";
import { useToast } from "@/hooks/shared/useToast";
import { ADMIN_ROLE_DOT_CLASS, ADMIN_ROLE_LABEL } from "@/lib/adminRoles";
import { ConfirmActionDialog } from "./ConfirmActionDialog";
import type {
  AddAdminInput,
  AdminItem,
  AdminRole,
  StaffOption,
} from "@/types/account/Admin";

type AddAdminDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  roleOptions: AdminRole[];
  staffOptions: StaffOption[];
  onSubmit: (
    input: AddAdminInput,
  ) => Promise<{ ok: true; admin: AdminItem } | { ok: false; error: string }>;
};

const roleChipVariants = cva(
  "inline-flex h-9 items-center gap-2 rounded-full border pr-3.5 pl-3 text-sm transition-colors",
  {
    variants: {
      selected: {
        true: "border-brand-600 bg-brand-50 font-semibold text-brand-800",
        false: "border-gray-200 bg-white text-gray-700 hover:bg-gray-50",
      },
    },
  },
);

export function AddAdminDialog({
  open,
  onOpenChange,
  roleOptions,
  staffOptions,
  onSubmit,
}: AddAdminDialogProps) {
  const toast = useToast();
  const [staffId, setStaffId] = useState("");
  const [role, setRole] = useState<AdminRole>("teacher");
  const [isConfirming, setIsConfirming] = useState(false);
  const [isSending, setIsSending] = useState(false);

  const options: SearchSelectOption[] = staffOptions.map((staff) => ({
    value: String(staff.sso_user_id),
    label: staff.name,
    description: staff.role_label,
  }));
  const selectedStaff = staffOptions.find(
    (staff) => String(staff.sso_user_id) === staffId,
  );

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setStaffId("");
      setRole("teacher");
      setIsConfirming(false);
    }
    onOpenChange(nextOpen);
  }

  function handleReview() {
    if (!selectedStaff) {
      toast.error("Pilih guru/staf dulu.");
      return;
    }
    setIsConfirming(true);
  }

  async function handleSubmit() {
    if (!selectedStaff) return;

    const input: AddAdminInput = {
      sso_user_id: selectedStaff.sso_user_id,
      role,
    };
    setIsSending(true);
    const result = await onSubmit(input);
    setIsSending(false);

    if (!result.ok) {
      toast.error("Gagal menambah akun", result.error);
      return;
    }

    toast.success("Akun ditambahkan");
    handleOpenChange(false);
  }

  return (
    <>
      <Dialog open={open && !isConfirming} onOpenChange={handleOpenChange}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>Tambah Akun</DialogTitle>
          </DialogHeader>

          <div className="space-y-5">
            <SearchSelectField
              id="add-admin-staff"
              label="Guru / staf"
              required
              value={staffId}
              options={options}
              onChange={setStaffId}
            />

            <div className="space-y-2">
              <Label>
                Peran <span className="ml-0.5 text-red-500">*</span>
              </Label>
              <div className="flex flex-wrap gap-2">
                {roleOptions.map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setRole(option)}
                    aria-pressed={role === option}
                    className={roleChipVariants({ selected: role === option })}
                  >
                    {role === option ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <span
                        className={`h-2 w-2 rounded-full ${ADMIN_ROLE_DOT_CLASS[option]}`}
                      />
                    )}
                    {ADMIN_ROLE_LABEL[option]}
                  </button>
                ))}
              </div>
            </div>

            <Button
              type="button"
              onClick={handleReview}
              className="h-10 w-full"
            >
              <UserPlus />
              Tambah
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmActionDialog
        open={open && isConfirming}
        onOpenChange={setIsConfirming}
        title="Tambah akun?"
        email={selectedStaff?.email ?? ""}
        confirmLabel="Tambah"
        icon={UserPlus}
        tone="neutral"
        isBusy={isSending}
        onConfirm={handleSubmit}
      />
    </>
  );
}
