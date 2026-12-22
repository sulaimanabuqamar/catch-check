"use client";

import { useEffect, useState } from "react";
import { listPending, onPendingChange, type Pending } from "@/lib/pending";

/** The photos waiting for signal, kept up to date. */
export function usePending() {
  const [items, setItems] = useState<Pending[]>([]);
  useEffect(() => {
    let live = true;
    const load = () => listPending().then((x) => live && setItems(x)).catch(() => {});
    load();
    const off = onPendingChange(load);
    return () => {
      live = false;
      off();
    };
  }, []);
  return items;
}
