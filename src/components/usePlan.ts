"use client";

// This person's plan and photos left this month, from /api/plan.
import { useCallback, useEffect, useState } from "react";
import { apiCall, idHeaders } from "@/lib/track";
import { PLANS_ON, type TierId } from "@/lib/plans";

export type PlanInfo = {
  tier: TierId;
  boats: number;
  allowance: number;
  used: number;
  left: number;
  boatName?: string | null;
  payments: boolean;
};

export function usePlan() {
  const [plan, setPlan] = useState<PlanInfo | null>(null);
  const load = useCallback(async () => {
    try {
      const r = await apiCall("/api/plan", { headers: idHeaders() });
      const d = await r.json();
      if (d.ok) setPlan(d);
    } catch {
      /* offline: no counter shown */
    }
  }, []);
  useEffect(() => {
    if (!PLANS_ON) return;
    let live = true;
    apiCall("/api/plan", { headers: idHeaders() })
      .then((r) => r.json())
      .then((d) => live && d.ok && setPlan(d))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  return { plan, reload: load };
}
