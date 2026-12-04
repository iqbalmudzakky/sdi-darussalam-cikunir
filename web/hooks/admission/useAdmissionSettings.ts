"use client";

import { useState } from "react";
import { useToast } from "@/hooks/shared/useToast";
import { saveAdmissionSettings } from "@/lib/api/admission/admissionSettings";
import type {
  AdmissionSettings,
  AdmissionSettingsPayload,
} from "@/types/admission/AdmissionSettings";

export type MoneyKey =
  | "registration_fee"
  | "tahfizh_yearly_fee"
  | "tahfizh_july_fee"
  | "unggulan_yearly_fee"
  | "unggulan_july_fee"
  | "darussalam_discount"
  | "other_discount";

export type TextKey =
  | "bank_name"
  | "bank_account_number"
  | "bank_account_name"
  | "principal_name"
  | "committee_chair_name"
  | "director_name"
  | "pmb_contact_phone"
  | "registration_opens_on"
  | "registration_closes_on";

type ContactForm = { name: string; phone: string };

type SettingsForm = Record<MoneyKey | TextKey, string> & {
  registration_always_open: boolean;
  letter_contacts: ContactForm[];
};

export function useAdmissionSettings(initial: AdmissionSettings) {
  const toast = useToast();
  const [form, setForm] = useState<SettingsForm>(() => toForm(initial));
  const [isSaving, setIsSaving] = useState(false);

  function setField(key: MoneyKey | TextKey, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function setAlwaysOpen(alwaysOpen: boolean) {
    setForm((prev) => ({ ...prev, registration_always_open: alwaysOpen }));
  }

  function setContact(index: number, field: keyof ContactForm, value: string) {
    setForm((prev) => ({
      ...prev,
      letter_contacts: prev.letter_contacts.map((contact, position) =>
        position === index ? { ...contact, [field]: value } : contact,
      ),
    }));
  }

  function addContact() {
    const emptyContact: ContactForm = { name: "", phone: "" };
    setForm((prev) => ({
      ...prev,
      letter_contacts: [...prev.letter_contacts, emptyContact],
    }));
  }

  function removeContact(index: number) {
    setForm((prev) => ({
      ...prev,
      letter_contacts: prev.letter_contacts.filter(
        (_, position) => position !== index,
      ),
    }));
  }

  async function save() {
    const payload = toPayload(form);
    setIsSaving(true);
    try {
      const result = await saveAdmissionSettings(payload);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Pengaturan PMB tersimpan");
    } catch (error) {
      console.error("Failed to save admission settings:", error);
      toast.error("Gagal menyimpan Pengaturan PMB");
    } finally {
      setIsSaving(false);
    }
  }

  return {
    form,
    isSaving,
    setField,
    setAlwaysOpen,
    setContact,
    addContact,
    removeContact,
    save,
  };
}

function toForm(initial: AdmissionSettings): SettingsForm {
  const form: SettingsForm = {
    registration_fee: String(initial.registration_fee),
    registration_opens_on: initial.registration_opens_on ?? "",
    registration_closes_on: initial.registration_closes_on ?? "",
    registration_always_open: initial.registration_always_open,
    tahfizh_yearly_fee: String(initial.tahfizh_yearly_fee),
    tahfizh_july_fee: String(initial.tahfizh_july_fee),
    unggulan_yearly_fee: String(initial.unggulan_yearly_fee),
    unggulan_july_fee: String(initial.unggulan_july_fee),
    darussalam_discount: String(initial.darussalam_discount),
    other_discount: String(initial.other_discount),
    bank_name: initial.bank_name,
    bank_account_number: initial.bank_account_number,
    bank_account_name: initial.bank_account_name,
    principal_name: initial.principal_name,
    committee_chair_name: initial.committee_chair_name,
    director_name: initial.director_name,
    pmb_contact_phone: initial.pmb_contact_phone,
    letter_contacts: initial.letter_contacts,
  };
  return form;
}

function toPayload(form: SettingsForm): AdmissionSettingsPayload {
  const payload: AdmissionSettingsPayload = {
    ...form,
    registration_fee: Number(form.registration_fee),
    registration_opens_on: form.registration_opens_on || null,
    registration_closes_on: form.registration_closes_on || null,
    tahfizh_yearly_fee: Number(form.tahfizh_yearly_fee),
    tahfizh_july_fee: Number(form.tahfizh_july_fee),
    unggulan_yearly_fee: Number(form.unggulan_yearly_fee),
    unggulan_july_fee: Number(form.unggulan_july_fee),
    darussalam_discount: Number(form.darussalam_discount),
    other_discount: Number(form.other_discount),
  };
  return payload;
}
