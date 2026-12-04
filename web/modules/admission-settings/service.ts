import { withDbLogging } from "@/modules/db/errors";
import { jakartaDateKey } from "@/modules/shared/date/jakartaDate";
import {
  DOKU_MDR_METHODS,
  DOKU_PPN_RATE,
} from "@/modules/shared/constant/integration/doku";
import * as repository from "./repository";
import type {
  AdmissionSettingsRow,
  DokuEstimate,
  SaveAdmissionSettingsInput,
} from "./entity";

export async function getSettings(): Promise<AdmissionSettingsRow> {
  const settings = await withDbLogging("admissionSettings.get", () =>
    repository.get(),
  );
  if (!settings) {
    throw new Error(
      "admission_settings row is missing — run the admission_settings migration.",
    );
  }
  return settings;
}

export async function saveSettings(
  input: SaveAdmissionSettingsInput,
): Promise<AdmissionSettingsRow> {
  await withDbLogging("admissionSettings.update", () =>
    repository.update(input),
  );
  return getSettings();
}

export async function getContactPhone(): Promise<string> {
  const settings = await getSettings();
  return settings.pmb_contact_phone;
}

export async function getRegistrationFee(): Promise<number> {
  const settings = await getSettings();
  return settings.registration_fee;
}

export async function isRegistrationOpen(): Promise<boolean> {
  const settings = await getSettings();
  if (settings.registration_always_open) return true;
  if (!settings.registration_opens_on || !settings.registration_closes_on) {
    return false;
  }

  const today = jakartaDateKey(new Date());
  const opensOn = jakartaDateKey(new Date(settings.registration_opens_on));
  const closesOn = jakartaDateKey(new Date(settings.registration_closes_on));
  const isOpen = today >= opensOn && today <= closesOn;
  return isOpen;
}

export function getDokuEstimates(fee: number): DokuEstimate[] {
  const estimates = DOKU_MDR_METHODS.map((method) => {
    const base = method.kind === "flat" ? method.value : fee * method.value;
    const deduction = Math.round(base * (1 + DOKU_PPN_RATE));
    const estimate: DokuEstimate = {
      method: method.label,
      deduction,
      received: fee - deduction,
    };
    return estimate;
  });
  return estimates;
}
