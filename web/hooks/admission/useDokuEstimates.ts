"use client";

import { useEffect, useState } from "react";
import { getDokuEstimates } from "@/lib/api/admission/admissionSettings";
import { DOKU_ESTIMATE_DEBOUNCE_MS } from "@/lib/shared/constant/admissionSettings";
import type { DokuEstimate } from "@/types/admission/AdmissionSettings";

export function useDokuEstimates(fee: string, initial: DokuEstimate[]) {
  const [estimates, setEstimates] = useState(initial);
  const amount = Number(fee);

  useEffect(() => {
    if (!amount) return;
    let cancelled = false;

    const load = async () => {
      try {
        const data = await getDokuEstimates(amount);
        if (cancelled) return;
        setEstimates(data.doku_estimates);
      } catch (error) {
        console.error("Failed to load DOKU estimates:", error);
      }
    };

    const timer = setTimeout(load, DOKU_ESTIMATE_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [amount]);

  return estimates;
}
