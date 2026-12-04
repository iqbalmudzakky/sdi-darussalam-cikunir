"use server";

import { requirePermission } from "@/lib/auth/session";
import type { AdmissionSettingsResponse } from "@/modules/admission-settings/dto";
import * as admissionSettingsService from "@/modules/admission-settings/service";

export async function getAdmissionSettings(): Promise<AdmissionSettingsResponse | null> {
  const user = await requirePermission("manage_pmb_settings");
  if (!user) return null;

  try {
    const settings = await admissionSettingsService.getSettings();
    const dokuEstimates = admissionSettingsService.getDokuEstimates(
      settings.registration_fee,
    );
    const response: AdmissionSettingsResponse = {
      ...settings,
      doku_estimates: dokuEstimates,
    };
    return response;
  } catch (error) {
    console.error(
      "lib/actions/admissionSettings.getAdmissionSettings failed:",
      error,
    );
    return null;
  }
}
