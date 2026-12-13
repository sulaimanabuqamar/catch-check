"use client";

import { useRouter } from "next/navigation";
import FeedbackForm from "@/components/FeedbackForm";

export default function ReportProblemPage() {
  const router = useRouter();
  return (
    <FeedbackForm
      source="report_problem"
      onDone={() => router.push("/settings")}
    />
  );
}
