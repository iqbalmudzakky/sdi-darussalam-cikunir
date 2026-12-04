import { z } from "zod";
import {
  MAX_ADMISSION_FEE,
  MAX_REGISTRATION_FEE,
} from "@/modules/shared/constant/admission/admissionSettings";
import { phoneNumber } from "@/modules/validation/validators";
import type { AdmissionSettingsRow, DokuEstimate } from "./entity";

const AmountSchema = z
  .number({ message: "Nominal harus berupa angka." })
  .int("Nominal harus angka bulat.")
  .min(0, "Nominal tidak boleh minus.")
  .max(MAX_ADMISSION_FEE, "Nominal terlalu besar. Periksa kembali angkanya.");

const RegistrationFeeSchema = z
  .number({ message: "Biaya pendaftaran harus berupa angka." })
  .int("Biaya pendaftaran harus angka bulat.")
  .min(1, "Biaya pendaftaran harus lebih dari 0.")
  .max(
    MAX_REGISTRATION_FEE,
    "Biaya pendaftaran maksimal Rp10.000.000. Periksa kembali angkanya.",
  );

const NullableDateSchema = z
  .string()
  .date("Format tanggal tidak valid.")
  .nullable();

const TextSchema = z
  .string()
  .trim()
  .min(1, "Semua isian wajib diisi.")
  .max(120, "Isian maksimal 120 karakter.");

export const SaveAdmissionSettingsRequestSchema = z
  .object({
    registration_fee: RegistrationFeeSchema,
    registration_opens_on: NullableDateSchema,
    registration_closes_on: NullableDateSchema,
    registration_always_open: z.boolean("Pilihan jadwal tidak valid."),
    tahfizh_yearly_fee: AmountSchema,
    tahfizh_july_fee: AmountSchema,
    unggulan_yearly_fee: AmountSchema,
    unggulan_july_fee: AmountSchema,
    darussalam_discount: AmountSchema,
    other_discount: AmountSchema,
    bank_name: TextSchema,
    bank_account_number: TextSchema,
    bank_account_name: TextSchema,
    principal_name: TextSchema,
    committee_chair_name: TextSchema,
    director_name: TextSchema,
    pmb_contact_phone: phoneNumber("No. WhatsApp PMB"),
    letter_contacts: z
      .array(
        z.object({
          name: TextSchema,
          phone: phoneNumber("No. WhatsApp CP"),
        }),
      )
      .min(1, "Isi minimal satu CP Bag. Keuangan.")
      .max(5, "CP Bag. Keuangan maksimal 5."),
  })
  .refine(
    (data) =>
      data.registration_always_open ||
      !data.registration_opens_on ||
      !data.registration_closes_on ||
      data.registration_closes_on >= data.registration_opens_on,
    {
      message: "Tanggal tutup harus sama atau setelah tanggal buka.",
      path: ["registration_closes_on"],
    },
  );

export const EstimateFeeQuerySchema = z.coerce
  .number()
  .int()
  .min(1)
  .max(MAX_REGISTRATION_FEE);

export type SaveAdmissionSettingsRequest = z.infer<
  typeof SaveAdmissionSettingsRequestSchema
>;

export type AdmissionSettingsResponse = Omit<
  AdmissionSettingsRow,
  "updated_at"
> & {
  doku_estimates: DokuEstimate[];
};

export type DokuEstimatesResponse = {
  doku_estimates: DokuEstimate[];
};
