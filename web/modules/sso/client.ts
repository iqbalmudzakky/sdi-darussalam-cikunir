import { createHash } from "crypto";
import {
  SCHOOL_NPSN,
  SSO_DEVICE_NAME,
  SSO_PROFILE_CACHE_MS,
  SSO_REQUEST_TIMEOUT_MS,
  SSO_STAFF_CACHE_MS,
} from "@/modules/shared/constant/account/sso";
import type { SchoolProfileStatsInput } from "@/modules/school-profile/entity";

export type FetchSchoolStatsResult =
  { ok: true; stats: SchoolProfileStatsInput } | { ok: false; message: string };

export type SsoCredentials = {
  identity: string;
  password: string;
};

export type SsoSignInResult =
  | { ok: true; token: string }
  | {
      ok: false;
      reason: "invalid" | "rate_limited" | "unavailable";
      retryAfterSeconds: number | null;
    };

export type SsoProfile = {
  id: number;
  name: string;
  type: string;
};

export type SsoProfileResult =
  | { ok: true; profile: SsoProfile }
  | { ok: false; reason: "invalid" | "unavailable" };

export type SsoStaff = {
  id: number;
  name: string;
  email: string;
  roleLabels: string[];
  active: boolean;
};

export type SsoStaffResult = { ok: true; staff: SsoStaff[] } | { ok: false };

type SsoStatsBody = {
  data?: {
    siswa_aktif?: unknown;
    guru_staf?: unknown;
  };
};

type SsoSignInBody = {
  data?: { token?: unknown };
};

type SsoProfileBody = {
  data?: {
    id?: unknown;
    nama?: unknown;
    tipe?: unknown;
  };
};

type SsoStaffRow = {
  id: number;
  nama: string;
  email: string | null;
  label_peran: string[] | null;
  aktif: boolean;
};

type SsoStaffBody = {
  data?: SsoStaffRow[];
};

type StaffCache = {
  staff: SsoStaff[];
  fetchedAt: number;
};

type ProfileCacheEntry = {
  result: SsoProfileResult;
  fetchedAt: number;
};

let staffCache: StaffCache | null = null;

const profileCache = new Map<string, ProfileCacheEntry>();

export async function signIn(
  credentials: SsoCredentials,
): Promise<SsoSignInResult> {
  const failure: SsoSignInResult = {
    ok: false,
    reason: "unavailable",
    retryAfterSeconds: null,
  };
  const baseUrl = process.env.SSO_BASE_URL;
  if (!baseUrl) {
    console.error("sso.signIn: SSO_BASE_URL is not set");
    return failure;
  }

  const url = `${baseUrl}/api/v1/auth/masuk`;
  const payload = {
    identitas: credentials.identity,
    kredensial: credentials.password,
    nama_perangkat: SSO_DEVICE_NAME,
  };
  const requestInit: RequestInit = {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(SSO_REQUEST_TIMEOUT_MS),
    cache: "no-store",
  };

  let body: SsoSignInBody;
  try {
    const response = await fetch(url, requestInit);
    if (response.status === 422) return { ...failure, reason: "invalid" };
    if (response.status === 429) {
      const retryAfterHeader = response.headers.get("Retry-After");
      const retryAfterSeconds = Number(retryAfterHeader);
      const rateLimited: SsoSignInResult = {
        ok: false,
        reason: "rate_limited",
        retryAfterSeconds: retryAfterSeconds || null,
      };
      return rateLimited;
    }
    if (!response.ok) {
      console.error("sso.signIn: SSO responded", response.status);
      return failure;
    }
    body = (await response.json()) as SsoSignInBody;
  } catch (error) {
    console.error("sso.signIn: request failed", error);
    return failure;
  }

  const token = body?.data?.token;
  if (typeof token !== "string") {
    console.error("sso.signIn: SSO returned no token");
    return failure;
  }

  const success: SsoSignInResult = { ok: true, token };
  return success;
}

export async function fetchProfile(token: string): Promise<SsoProfileResult> {
  const baseUrl = process.env.SSO_BASE_URL;
  if (!baseUrl) {
    console.error("sso.fetchProfile: SSO_BASE_URL is not set");
    return { ok: false, reason: "unavailable" };
  }

  const url = `${baseUrl}/api/v1/saya`;
  const requestInit: RequestInit = {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(SSO_REQUEST_TIMEOUT_MS),
    cache: "no-store",
  };

  let body: SsoProfileBody;
  try {
    const response = await fetch(url, requestInit);
    if (response.status === 401) return { ok: false, reason: "invalid" };
    if (!response.ok) {
      console.error("sso.fetchProfile: SSO responded", response.status);
      return { ok: false, reason: "unavailable" };
    }
    body = (await response.json()) as SsoProfileBody;
  } catch (error) {
    console.error("sso.fetchProfile: request failed", error);
    return { ok: false, reason: "unavailable" };
  }

  const id = body?.data?.id;
  const name = body?.data?.nama;
  const type = body?.data?.tipe;
  if (
    typeof id !== "number" ||
    typeof name !== "string" ||
    typeof type !== "string"
  ) {
    console.error("sso.fetchProfile: SSO returned an incomplete profile");
    return { ok: false, reason: "unavailable" };
  }

  const profile: SsoProfile = {
    id,
    name,
    type,
  };
  const success: SsoProfileResult = { ok: true, profile };
  return success;
}

export async function fetchProfileCached(
  token: string,
): Promise<SsoProfileResult> {
  const cacheKey = createHash("sha256").update(token).digest("hex");
  const cached = profileCache.get(cacheKey);
  const cacheAgeMs = cached ? Date.now() - cached.fetchedAt : Infinity;
  if (cached && cacheAgeMs < SSO_PROFILE_CACHE_MS) return cached.result;

  const result = await fetchProfile(token);
  if (!result.ok && result.reason === "unavailable") return result;

  for (const [key, entry] of profileCache) {
    const entryAgeMs = Date.now() - entry.fetchedAt;
    if (entryAgeMs >= SSO_PROFILE_CACHE_MS) profileCache.delete(key);
  }
  const entry: ProfileCacheEntry = { result, fetchedAt: Date.now() };
  profileCache.set(cacheKey, entry);
  return result;
}

export async function signOut(token: string): Promise<void> {
  const baseUrl = process.env.SSO_BASE_URL;
  if (!baseUrl) {
    console.error("sso.signOut: SSO_BASE_URL is not set");
    return;
  }

  const url = `${baseUrl}/api/v1/auth/keluar`;
  const requestInit: RequestInit = {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(SSO_REQUEST_TIMEOUT_MS),
    cache: "no-store",
  };

  try {
    const response = await fetch(url, requestInit);
    if (!response.ok) {
      console.error("sso.signOut: SSO responded", response.status);
    }
  } catch (error) {
    console.error("sso.signOut: request failed", error);
  }
}

export async function fetchStaff(): Promise<SsoStaffResult> {
  const cacheAgeMs = staffCache ? Date.now() - staffCache.fetchedAt : Infinity;
  if (staffCache && cacheAgeMs < SSO_STAFF_CACHE_MS) {
    const cached: SsoStaffResult = { ok: true, staff: staffCache.staff };
    return cached;
  }

  const baseUrl = process.env.SSO_BASE_URL;
  const token = process.env.SSO_PMB_TOKEN;
  if (!baseUrl || !token) {
    console.error("sso.fetchStaff: SSO_BASE_URL or SSO_PMB_TOKEN is not set");
    return { ok: false };
  }

  const url = `${baseUrl}/api/v1/pmb/sekolah/${SCHOOL_NPSN}/staf`;
  const requestInit: RequestInit = {
    headers: {
      "X-PMB-Token": token,
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(SSO_REQUEST_TIMEOUT_MS),
    cache: "no-store",
  };

  let body: SsoStaffBody;
  try {
    const response = await fetch(url, requestInit);
    if (!response.ok) {
      console.error("sso.fetchStaff: SSO responded", response.status);
      return { ok: false };
    }
    body = (await response.json()) as SsoStaffBody;
  } catch (error) {
    console.error("sso.fetchStaff: request failed", error);
    return { ok: false };
  }

  if (!Array.isArray(body?.data)) {
    console.error("sso.fetchStaff: SSO returned no staff list");
    return { ok: false };
  }

  const staff = body.data.map((row) => {
    const person: SsoStaff = {
      id: row.id,
      name: row.nama,
      email: row.email ?? "",
      roleLabels: row.label_peran ?? [],
      active: row.aktif,
    };
    return person;
  });
  staffCache = { staff, fetchedAt: Date.now() };
  const success: SsoStaffResult = { ok: true, staff };
  return success;
}

export async function fetchSchoolStats(): Promise<FetchSchoolStatsResult> {
  const baseUrl = process.env.SSO_BASE_URL;
  const token = process.env.SSO_PMB_TOKEN;
  if (!baseUrl || !token) {
    return { ok: false, message: "SSO_BASE_URL or SSO_PMB_TOKEN is not set" };
  }

  const url = `${baseUrl}/api/v1/pmb/sekolah/${SCHOOL_NPSN}/statistik`;
  const requestInit: RequestInit = {
    headers: {
      "X-PMB-Token": token,
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(SSO_REQUEST_TIMEOUT_MS),
    cache: "no-store",
  };

  let response: Response;
  try {
    response = await fetch(url, requestInit);
  } catch (error) {
    return { ok: false, message: `SSO request failed: ${String(error)}` };
  }

  if (!response.ok) {
    return { ok: false, message: `SSO responded ${response.status}` };
  }

  let body: SsoStatsBody;
  try {
    body = (await response.json()) as SsoStatsBody;
  } catch (error) {
    return {
      ok: false,
      message: `SSO returned invalid JSON: ${String(error)}`,
    };
  }
  const activeStudentCount = body?.data?.siswa_aktif;
  const staffCount = body?.data?.guru_staf;

  if (
    typeof activeStudentCount !== "number" ||
    !Number.isInteger(activeStudentCount) ||
    activeStudentCount <= 0 ||
    typeof staffCount !== "number" ||
    !Number.isInteger(staffCount) ||
    staffCount <= 0
  ) {
    return {
      ok: false,
      message: `SSO returned implausible counts: siswa_aktif=${String(activeStudentCount)}, guru_staf=${String(staffCount)}`,
    };
  }

  const stats: SchoolProfileStatsInput = {
    activeStudentCount,
    staffCount,
  };
  const success: FetchSchoolStatsResult = { ok: true, stats };
  return success;
}
