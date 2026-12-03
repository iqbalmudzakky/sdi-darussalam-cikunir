export const MOBILE_CORS_MAX_AGE_SECONDS = 600;

// Aksi PATCH pendaftar yang boleh dari aplikasi HP (F22): yang singkat dan sering dikerjakan di HP.
export const MOBILE_REGISTRATION_ACTIONS: readonly string[] = [
  "send_form_link",
  "send_documents",
  "mark_reminded",
  "mark_paid",
  "toggle_document",
  "schedule",
];
