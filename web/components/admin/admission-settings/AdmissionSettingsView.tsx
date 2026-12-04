"use client";

import { useState } from "react";
import { cva } from "class-variance-authority";
import {
  CalendarDays,
  Check,
  FileText,
  Landmark,
  Loader2,
  PenLine,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/form/button";
import { useAdmissionSettings } from "@/hooks/admission/useAdmissionSettings";
import { useDokuEstimates } from "@/hooks/admission/useDokuEstimates";
import {
  BANK_FIELDS,
  SIGNER_FIELDS,
} from "@/lib/shared/constant/admissionSettings";
import type { AdmissionSettings } from "@/types/admission/AdmissionSettings";
import {
  DiscountCard,
  FeeCard,
  FinanceContactCard,
  PmbContactCard,
  RegistrationFeeCard,
  ScheduleCard,
  TextCard,
} from "./AdmissionSettingsCards";

type AdmissionSettingsViewProps = {
  initial: AdmissionSettings;
};

type SettingsTab = "registration" | "fees" | "letters";

const TABS = [
  { key: "registration", label: "Pendaftaran", Icon: CalendarDays },
  { key: "fees", label: "Biaya", Icon: Wallet },
  { key: "letters", label: "Surat", Icon: FileText },
] as const;

const tabVariants = cva(
  [
    "flex cursor-pointer items-center gap-1.5 rounded-full px-2.75 py-2 text-[13px]",
    "whitespace-nowrap transition-colors md:px-3.5 md:py-2.25 md:text-sm",
  ],
  {
    variants: {
      active: {
        true: "bg-brand-600 font-semibold text-white",
        false:
          "border border-brand-100 bg-white font-medium text-brand-700 hover:bg-brand-100",
      },
    },
  },
);

const columnClassName = "space-y-4";

export function AdmissionSettingsView({ initial }: AdmissionSettingsViewProps) {
  const state = useAdmissionSettings(initial);
  const estimates = useDokuEstimates(
    state.form.registration_fee,
    initial.doku_estimates,
  );
  const [tab, setTab] = useState<SettingsTab>("registration");
  const saveIcon = state.isSaving ? (
    <Loader2 className="h-4 w-4 animate-spin" />
  ) : (
    <Check className="h-4 w-4" />
  );

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-gray-900 sm:text-2xl">
          Pengaturan PMB
        </h1>
        <Button
          type="button"
          onClick={state.save}
          disabled={state.isSaving}
          className="hidden h-10 px-4 sm:inline-flex"
        >
          {saveIcon}
          Simpan
        </Button>
      </div>

      <div role="tablist" className="flex gap-1.5 overflow-x-auto md:gap-2">
        {TABS.map(({ key, label, Icon }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={tabVariants({ active: tab === key })}
          >
            <Icon className="h-3.5 w-3.5 md:h-4 md:w-4" />
            {label}
          </button>
        ))}
      </div>

      <div role="tabpanel" className="grid items-start gap-4 lg:grid-cols-2">
        {tab === "registration" && (
          <>
            <ScheduleCard state={state} />
            <PmbContactCard state={state} />
          </>
        )}

        {tab === "fees" && (
          <>
            <div className={columnClassName}>
              <RegistrationFeeCard state={state} estimates={estimates} />
              <FeeCard state={state} />
            </div>
            <div className={columnClassName}>
              <TextCard
                state={state}
                title="Rekening pembayaran"
                icon={Landmark}
                fields={BANK_FIELDS}
              />
              <DiscountCard state={state} />
            </div>
          </>
        )}

        {tab === "letters" && (
          <>
            <TextCard
              state={state}
              title="Penanda tangan"
              icon={PenLine}
              fields={SIGNER_FIELDS}
            />
            <FinanceContactCard state={state} />
          </>
        )}
      </div>

      <Button
        type="button"
        onClick={state.save}
        disabled={state.isSaving}
        className="h-11 w-full sm:hidden"
      >
        {saveIcon}
        Simpan
      </Button>
    </div>
  );
}
