export const LOGIN_RATE_LIMIT_MAX_PER_EMAIL = 5;
export const LOGIN_RATE_LIMIT_MAX_PER_IP = 20;
export const LOGIN_RATE_LIMIT_WINDOW_MINUTES = 15;

export type LoginFailureReason =
  "invalid_credentials" | "rate_limited" | "not_registered" | "sso_unavailable";

export const SSO_SIGN_IN_FAILURE_REASON: Record<
  "invalid" | "rate_limited" | "unavailable",
  LoginFailureReason
> = {
  invalid: "invalid_credentials",
  rate_limited: "rate_limited",
  unavailable: "sso_unavailable",
};

export const LOGIN_FAILURE_STATUS: Record<LoginFailureReason, number> = {
  invalid_credentials: 401,
  rate_limited: 429,
  not_registered: 403,
  sso_unavailable: 503,
};

export const LOGIN_FAILURE_MESSAGE: Record<
  Exclude<LoginFailureReason, "rate_limited">,
  string
> = {
  invalid_credentials: "Email/username atau password salah.",
  not_registered: "Akun belum terdaftar di PMB. Hubungi Kepala Sekolah.",
  sso_unavailable: "Gagal masuk. Coba lagi sebentar lagi.",
};

export type AddAdminFailure =
  "already_exists" | "forbidden_role" | "staff_not_found" | "sso_unavailable";

export const ADD_ADMIN_FAILURE_STATUS: Record<AddAdminFailure, number> = {
  already_exists: 409,
  forbidden_role: 403,
  staff_not_found: 404,
  sso_unavailable: 503,
};
