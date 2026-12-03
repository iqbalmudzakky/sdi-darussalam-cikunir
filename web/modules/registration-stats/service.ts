import { withDbLogging } from "@/modules/db/errors";
import type { TransactionSql } from "postgres";
import * as registrationService from "@/modules/registration/service";
import type { RegistrationSourceCounts } from "@/modules/registration/entity";
import { jakartaDateKey } from "@/modules/shared/date/jakartaDate";
import {
  ACADEMIC_YEAR_START_MONTH,
  EMPTY_PROGRAM_CODE,
  REGISTRATION_SOURCE_LABEL,
  REGISTRATION_STATUS_LABEL,
  REGISTRATION_TYPE_LABEL,
  SUMMARY_ACADEMIC_YEAR_COUNT,
  SUMMARY_PROGRAM_LABEL,
} from "@/modules/shared/constant/admission/registration";
import * as repository from "./repository";
import type {
  AcademicYearSummaryResponse,
  RegistrationSummaryResponse,
  SummaryBreakdownItem,
  YearRegistrationSummary,
} from "./dto";
import type { RegistrationStats } from "./entity";

function toSummary(
  stats: RegistrationStats,
  counts: RegistrationSourceCounts,
): AcademicYearSummaryResponse {
  return {
    academic_year: stats.academic_year,
    is_current: stats.is_current,
    online_count: counts.online,
    offline_recorded_count: counts.offline_recorded,
    offline_pending_count: stats.offline_count,
    total: counts.online + counts.offline_recorded + stats.offline_count,
  };
}

export async function listAcademicYears(): Promise<
  AcademicYearSummaryResponse[]
> {
  const years = await withDbLogging("registrationStats.list", () =>
    repository.list(),
  );

  const countsByYear = await registrationService.getSourceCountsForAllYears();
  const emptyCounts: RegistrationSourceCounts = {
    online: 0,
    offline_recorded: 0,
  };

  return years.map((year) =>
    toSummary(year, countsByYear.get(year.academic_year) ?? emptyCounts),
  );
}

export async function getSummary(
  academicYear: string,
): Promise<AcademicYearSummaryResponse | null> {
  const stats = await withDbLogging("registrationStats.get", () =>
    repository.get(academicYear),
  );
  if (!stats) return null;

  const counts = await registrationService.getSourceCounts(academicYear);
  return toSummary(stats, counts);
}

export async function getCurrentSummary(): Promise<AcademicYearSummaryResponse | null> {
  const current = await withDbLogging("registrationStats.getCurrent", () =>
    repository.getCurrent(),
  );
  if (!current) return null;

  return getSummary(current.academic_year);
}

export async function addAcademicYear(
  academicYear: string,
): Promise<AcademicYearSummaryResponse> {
  const created = await withDbLogging("registrationStats.create", () =>
    repository.create(academicYear),
  );
  return toSummary(created, { online: 0, offline_recorded: 0 });
}

export async function saveOfflineCount(
  academicYear: string,
  offlineCount: number,
): Promise<AcademicYearSummaryResponse | null> {
  const updated = await withDbLogging("registrationStats.setOfflineCount", () =>
    repository.setOfflineCount(academicYear, offlineCount),
  );
  if (!updated) return null;

  const counts = await registrationService.getSourceCounts(academicYear);
  return toSummary(updated, counts);
}

export async function findCurrentAcademicYearWithin(
  tx: TransactionSql,
): Promise<string | null> {
  return withDbLogging("registrationStats.findCurrentAcademicYearWithin", () =>
    repository.findCurrentAcademicYearWithin(tx),
  );
}

export async function getCurrentAcademicYear(): Promise<string | null> {
  const current = await withDbLogging("registrationStats.getCurrent", () =>
    repository.getCurrent(),
  );
  return current?.academic_year ?? null;
}

export async function ensureAcademicYearWithin(
  tx: TransactionSql,
  academicYear: string,
): Promise<void> {
  await withDbLogging("registrationStats.ensureExistsWithin", () =>
    repository.ensureExistsWithin(tx, academicYear),
  );
}

export async function setCurrentAcademicYear(
  academicYear: string,
): Promise<AcademicYearSummaryResponse> {
  const updated = await withDbLogging("registrationStats.setCurrent", () =>
    repository.setCurrent(academicYear),
  );
  const counts = await registrationService.getSourceCounts(academicYear);
  return toSummary(updated, counts);
}

export async function getRegistrationSummary(
  now: Date,
): Promise<RegistrationSummaryResponse> {
  try {
    const todayKey = jakartaDateKey(now);
    const [year, month] = todayKey.split("-").map(Number);
    const startYear = month >= ACADEMIC_YEAR_START_MONTH ? year : year - 1;
    const academicYears: string[] = [];
    for (let offset = 0; offset < SUMMARY_ACADEMIC_YEAR_COUNT; offset++) {
      const firstYear = startYear + offset;
      const academicYear = `${firstYear}/${firstYear + 1}`;
      academicYears.push(academicYear);
    }

    // Angka lencana menu PMB di aplikasi HP: pendaftar Baru yang belum ditindaklanjuti (F22).
    const [rows, yearStats, pendingFollowUp] = await Promise.all([
      registrationService.listBreakdownCounts(),
      withDbLogging("registrationStats.list", () => repository.list()),
      registrationService.countPendingFollowUp(),
    ]);
    const totalsByYear = new Map<string, Map<string, number>>();
    for (const row of rows) {
      const yearTotals =
        totalsByYear.get(row.academic_year) ?? new Map<string, number>();
      const program = row.program ?? EMPTY_PROGRAM_CODE;
      const keys = [
        "total",
        `status:${row.status}`,
        `program:${program}`,
        `type:${row.registration_type}`,
        `source:${row.source}`,
      ];
      for (const key of keys) {
        const current = yearTotals.get(key) ?? 0;
        const total = current + row.count;
        yearTotals.set(key, total);
      }
      totalsByYear.set(row.academic_year, yearTotals);
    }

    const summaries = academicYears.map((academicYear) => {
      const stats = yearStats.find(
        (item) => item.academic_year === academicYear,
      );
      const offlineNotEntered = stats?.offline_count ?? 0;
      const yearTotals =
        totalsByYear.get(academicYear) ?? new Map<string, number>();
      return toYearSummary(academicYear, yearTotals, offlineNotEntered);
    });
    const yearsWithRegistrations = summaries.filter(
      (summary) => summary.total > 0,
    );
    const response: RegistrationSummaryResponse = {
      academic_years: yearsWithRegistrations,
      pending_follow_up: pendingFollowUp,
      updated_at: now.toISOString(),
    };
    return response;
  } catch (error) {
    console.error("registrationStats.getRegistrationSummary failed:", error);
    throw error;
  }
}

function toYearSummary(
  academicYear: string,
  yearTotals: Map<string, number>,
  offlineNotEntered: number,
): YearRegistrationSummary {
  const enteredCount = yearTotals.get("total") ?? 0;
  const summary: YearRegistrationSummary = {
    academic_year: academicYear,
    total: enteredCount + offlineNotEntered,
    offline_not_entered: offlineNotEntered,
    by_status: toBreakdown(yearTotals, "status", REGISTRATION_STATUS_LABEL),
    by_program: toBreakdown(yearTotals, "program", SUMMARY_PROGRAM_LABEL),
    by_type: toBreakdown(yearTotals, "type", REGISTRATION_TYPE_LABEL),
    by_source: toBreakdown(yearTotals, "source", REGISTRATION_SOURCE_LABEL),
  };
  return summary;
}

function toBreakdown(
  yearTotals: Map<string, number>,
  group: string,
  labels: Record<string, string>,
): SummaryBreakdownItem[] {
  const items = Object.entries(labels).map(([code, label]) => {
    const totalKey = `${group}:${code}`;
    const item: SummaryBreakdownItem = {
      kode: code,
      label,
      jumlah: yearTotals.get(totalKey) ?? 0,
    };
    return item;
  });
  const nonEmptyItems = items.filter((item) => item.jumlah > 0);
  return nonEmptyItems;
}
