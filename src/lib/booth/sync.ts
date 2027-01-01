// Uploads visits saved on the device. Every step can safely be repeated, so a
// signal lost half-way just means the step runs again later.
import type { BoothPhoto, Payment, ServerGuest, Visit } from "./types";
import { markUploaded, needsUpload, photosOf } from "./visits";

/** No signal or a server fault: stop and try everything again later. */
export class OfflineError extends Error {}
/** The session ran out: the operator has to sign in again. */
export class SignedOutError extends Error {}

export type BoothApi = {
  startGuest(v: Visit): Promise<ServerGuest>;
  uploadPhoto(v: Visit, guest: ServerGuest, photo: BoothPhoto): Promise<void>;
  savePayment(v: Visit, guest: ServerGuest, payment: Payment): Promise<void>;
};

export type VisitStore = {
  list(): Promise<Visit[]>;
  /** Reads, changes and writes one visit in a single step. Returns null if it was removed. */
  update(id: string, change: (v: Visit) => Visit): Promise<Visit | null>;
};

export type SyncResult = { uploaded: number; failed: number; stopped: "offline" | "signed-out" | null };

async function syncOne(id: string, first: Visit, store: VisitStore, api: BoothApi): Promise<void> {
  let v: Visit | null = first;
  if (!v.guest) {
    const guest = await api.startGuest(v);
    v = await store.update(id, (x) => ({ ...x, guest }));
  }
  if (!v?.guest) return;
  // Each photo is remembered on its own, so a lost signal never sends one twice.
  for (const photo of photosOf(v).filter((p) => !p.uploaded)) {
    if (!v?.guest) return;
    await api.uploadPhoto(v, v.guest, photo);
    v = await store.update(id, (x) => markUploaded(x, photo.id));
  }
  if (!v?.guest || !v.payment || v.payment.synced) return;
  const sent = v.payment;
  await api.savePayment(v, v.guest, sent);
  await store.update(id, (x) => {
    const p = x.payment;
    // The operator may have changed it while it was on its way.
    const unchanged = p && p.voided === sent.voided && p.method === sent.method && p.amountPaise === sent.amountPaise;
    return unchanged ? { ...x, payment: { ...p, synced: true } } : x;
  });
}

/** Uploads everything waiting, oldest first. */
export async function syncAll(store: VisitStore, api: BoothApi): Promise<SyncResult> {
  const waiting = (await store.list()).filter(needsUpload).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const result: SyncResult = { uploaded: 0, failed: 0, stopped: null };
  for (const visit of waiting) {
    try {
      await syncOne(visit.id, visit, store, api);
      await store.update(visit.id, (x) => ({ ...x, error: null }));
      result.uploaded += 1;
    } catch (e) {
      if (e instanceof OfflineError) return { ...result, stopped: "offline" };
      if (e instanceof SignedOutError) return { ...result, stopped: "signed-out" };
      // Refused for this visit only (for example the event is closed): keep it and carry on.
      await store.update(visit.id, (x) => ({ ...x, error: (e as Error).message }));
      result.failed += 1;
    }
  }
  return result;
}
