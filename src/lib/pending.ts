"use client";

// Photos taken with no signal. Kept on the phone (IndexedDB, so they survive closing the app), marked as
// waiting, and checked by themselves once the phone is back online. Each photo is sent to the AI once:
// the result is stored with the photo and the check screen opens it without asking the AI again. A photo
// uses one of the plan's photos only when the server has checked it.
import { estimate, type Guess, type EstimateFail } from "./estimate";
import { track } from "./track";

export type PendingStatus = "waiting" | "checking" | "ready" | "failed";
// The photo is stored as bytes, not as a Blob: Safari refuses Blobs in IndexedDB in private browsing.
type Stored = Omit<Pending, "photo"> & { bytes: ArrayBuffer; type: string };
export type Pending = {
  id: string;
  photo: Blob;
  upload: boolean;
  createdAt: number;
  status: PendingStatus;
  tries: number;
  startedAt?: number;
  guess?: Guess;
  fail?: EstimateFail;
};

const DB = "cc-pending";
const STORE = "photos";
const EVT = "cc-pending";
const MAX_TRIES = 5;

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: "id" });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    t.oncomplete = () => {
      db.close();
      res(req ? (req.result as T) : undefined);
    };
    t.onerror = () => rej(t.error);
  });
}
const changed = () => window.dispatchEvent(new Event(EVT));

const load = (x: Stored): Pending => {
  const { bytes, type, ...rest } = x;
  return { ...rest, photo: new Blob([bytes], { type: type || "image/jpeg" }) };
};
export async function listPending(): Promise<Pending[]> {
  if (typeof indexedDB === "undefined") return [];
  const all = (await tx<Stored[]>("readonly", (s) => s.getAll())) ?? [];
  return all.map(load).sort((a, b) => a.createdAt - b.createdAt);
}
export async function getPending(id: string) {
  const x = await tx<Stored>("readonly", (s) => s.get(id));
  return x ? load(x) : undefined;
}
async function put(p: Pending) {
  const { photo, ...rest } = p;
  const stored: Stored = { ...rest, bytes: await photo.arrayBuffer(), type: photo.type };
  await tx("readwrite", (s) => s.put(stored));
  changed();
}
export async function removePending(id: string) {
  await tx("readwrite", (s) => s.delete(id));
  changed();
}
export async function addPending(photo: Blob, upload: boolean) {
  const p: Pending = { id: crypto.randomUUID(), photo, upload, createdAt: Date.now(), status: "waiting", tries: 0 };
  await put(p);
  track("pending_saved", { upload });
  return p.id;
}
export const onPendingChange = (cb: () => void) => {
  window.addEventListener(EVT, cb);
  return () => window.removeEventListener(EVT, cb);
};

let running = false;
type Locks = { request: (n: string, o: object, f: (lock: unknown) => Promise<void>) => Promise<void> };
/** Checks every waiting photo, one at a time. Safe to call often: one run at a time, in one tab. */
export async function runPending() {
  if (running || typeof navigator === "undefined" || !navigator.onLine || typeof indexedDB === "undefined") return;
  running = true;
  const work = async () => {
    for (const p of await listPending()) {
      if (!navigator.onLine) break;
      // a check that was cut off (the app was closed during it) is tried again after two minutes
      const stale = p.status === "checking" && Date.now() - (p.startedAt ?? 0) > 120_000;
      if (p.status !== "waiting" && !stale) continue;
      await put({ ...p, status: "checking", startedAt: Date.now(), tries: p.tries + 1 });
      const url = URL.createObjectURL(p.photo);
      let r: Guess | { fail: EstimateFail };
      try {
        r = await estimate(url, p.upload);
      } finally {
        URL.revokeObjectURL(url);
      }
      if (!("fail" in r)) {
        await put({ ...p, status: "ready", guess: r, tries: p.tries + 1 });
        track("pending_checked", { waitedMs: Date.now() - p.createdAt });
      } else if (r.fail === "offline" || r.fail === "slow") {
        await put({ ...p, status: "waiting", tries: p.tries + 1 });
        break;
      } else {
        // the server or the AI said no (or no photos left): stop trying by itself, the person can open it
        const tries = p.tries + 1;
        await put({ ...p, status: tries >= MAX_TRIES || r.fail === "allowance" || r.fail === "tier" ? "failed" : "waiting", fail: r.fail, tries });
        track("pending_fail", { fail: r.fail, tries });
      }
    }
  };
  try {
    // one tab at a time, where the browser can tell
    const locks = (navigator as Navigator & { locks?: Locks }).locks;
    if (locks) await locks.request("cc-pending", { ifAvailable: true }, async (lock: unknown) => { if (lock) await work(); });
    else await work();
  } finally {
    running = false;
  }
}
