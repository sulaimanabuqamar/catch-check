"use client";

// Home: photos taken with no signal, until they are checked and opened.
import { useEffect, useMemo } from "react";
import { useLang } from "./useLang";
import { usePending } from "./usePending";
import { Row, Section } from "./ios";
import type { Pending } from "@/lib/pending";

function Thumb({ blob }: { blob: Blob }) {
  const url = useMemo(() => URL.createObjectURL(blob), [blob]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt="" className="h-[42px] w-[56px] rounded-[10px] object-cover" /> : <span className="block h-[42px] w-[56px] rounded-[10px] bg-fill" />;
}

export default function PendingList() {
  const { t } = useLang();
  const items = usePending();
  if (items.length === 0) return null;
  const label = (p: Pending) =>
    p.status === "ready" ? t.pendingReady : p.status === "failed" ? t.pendingFailed : p.status === "checking" ? t.pendingChecking : t.pendingWaiting;
  return (
    <Section header={t.pendingTitle}>
      {items.map((p) => {
        const open = p.status === "ready" || p.status === "failed";
        return (
          <Row
            key={p.id}
            inset={84}
            leading={<Thumb blob={p.photo} />}
            href={open ? `/check?pending=${p.id}` : undefined}
            chevron={open}
            sub={new Date(p.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          >
            <span className={p.status === "ready" ? "font-semibold" : ""}>{label(p)}</span>
          </Row>
        );
      })}
    </Section>
  );
}
