"use client";

// The only places plans are offered outside Settings → Plan: a sheet when the photos run out, and one when a
// Free user opens the whole-catch check. Both have "Not now".
import { useRouter } from "next/navigation";
import { useLang } from "./useLang";
import { PrimaryButton, Sheet, TextButton } from "./ios";
import { track } from "@/lib/track";
import type { PlanInfo } from "./usePlan";

export default function PlanSheet({
  open,
  kind,
  plan,
  onClose,
}: {
  open: boolean;
  kind: "allowance" | "tier";
  plan: PlanInfo | null;
  onClose: () => void;
}) {
  const { t } = useLang();
  const router = useRouter();
  const title =
    kind === "tier" ? t.tierTitle : plan && plan.tier !== "free" ? t.limitPaid(plan.allowance) : t.limitFree(plan?.allowance ?? 10);
  return (
    <Sheet open={open} onClose={onClose} title={title} bare>
      <div className="px-2 pb-2 pt-3 text-center">
        <h2 className="text-title2 font-bold">{title}</h2>
        <p className="mx-auto mt-2 max-w-[22rem] text-body text-label2">{kind === "tier" ? t.tierBody : t.limitBody}</p>
      </div>
      <div className="mt-6 space-y-1">
        <PrimaryButton
          onClick={() => {
            track("plan_sheet", { kind, choice: "plans" });
            router.push("/plans");
          }}
        >
          {t.plansSeePlans}
        </PrimaryButton>
        <TextButton
          className="w-full"
          onClick={() => {
            track("plan_sheet", { kind, choice: "not now" });
            onClose();
          }}
        >
          {t.notNow}
        </TextButton>
      </div>
    </Sheet>
  );
}
