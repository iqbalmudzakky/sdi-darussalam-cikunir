"use client";

import { cva } from "class-variance-authority";
import { Loader2, Mail, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/form/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/overlay/dialog";

type ConfirmActionDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  email: string;
  confirmLabel: string;
  icon: LucideIcon;
  tone: "neutral" | "danger";
  isBusy: boolean;
  onConfirm: () => void;
};

const confirmIconVariants = cva(
  "flex h-16 w-16 items-center justify-center rounded-full",
  {
    variants: {
      tone: {
        neutral: "bg-gray-100 text-gray-700",
        danger: "bg-red-50 text-red-600",
      },
    },
  },
);

const confirmButtonVariants = cva("h-10 flex-1 text-white", {
  variants: {
    tone: {
      neutral: "bg-brand-600 hover:bg-brand-700",
      danger: "bg-red-600 hover:bg-red-700",
    },
  },
});

const emailChipClassName =
  "inline-flex max-w-full items-center gap-1.5 rounded-full border border-gray-200 bg-gray-50 py-1 pr-3 pl-2.5 text-sm font-semibold text-gray-700";

export function ConfirmActionDialog({
  open,
  onOpenChange,
  title,
  email,
  confirmLabel,
  icon: Icon,
  tone,
  isBusy,
  onConfirm,
}: ConfirmActionDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm" showCloseButton={false}>
        <div className="flex flex-col items-center gap-3.5 text-center">
          <span className={confirmIconVariants({ tone })}>
            <Icon className="h-7 w-7" />
          </span>
          <DialogTitle className="text-lg">{title}</DialogTitle>
          <span className={emailChipClassName}>
            <Mail className="h-3.5 w-3.5 shrink-0 text-gray-500" />
            <span className="truncate">{email}</span>
          </span>
        </div>

        <div className="mt-6 flex gap-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isBusy}
            className="h-10 flex-1"
          >
            Batal
          </Button>
          <Button
            type="button"
            onClick={onConfirm}
            disabled={isBusy}
            className={confirmButtonVariants({ tone })}
          >
            {isBusy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              confirmLabel
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
