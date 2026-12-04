import type {
  AdmissionSettingsResponse,
  DokuEstimatesResponse,
  SaveAdmissionSettingsRequest,
} from "@/modules/admission-settings/dto";
import type { DokuEstimate as DokuEstimateEntity } from "@/modules/admission-settings/entity";

export type AdmissionSettings = AdmissionSettingsResponse;

export type AdmissionSettingsPayload = SaveAdmissionSettingsRequest;

export type DokuEstimate = DokuEstimateEntity;

export type DokuEstimates = DokuEstimatesResponse;

export type SaveAdmissionSettingsResult =
  { ok: true; settings: AdmissionSettings } | { ok: false; error: string };
