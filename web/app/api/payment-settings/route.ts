import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/session";
import {
  EstimateFeeQuerySchema,
  type DokuEstimatesResponse,
} from "@/modules/admission-settings/dto";
import * as admissionSettingsService from "@/modules/admission-settings/service";

export async function GET(request: Request) {
  const user = await requirePermission("manage_pmb_settings");
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const parsed = EstimateFeeQuerySchema.safeParse(searchParams.get("fee"));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Nominal tidak valid." },
      { status: 400 },
    );
  }

  const dokuEstimates = admissionSettingsService.getDokuEstimates(parsed.data);
  const response: DokuEstimatesResponse = {
    doku_estimates: dokuEstimates,
  };
  return NextResponse.json(response);
}
