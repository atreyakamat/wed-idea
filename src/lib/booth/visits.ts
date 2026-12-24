// Pure rules about booth visits: what still needs uploading, and money.
import { formatIstDate } from "@/lib/events/time";
import type { Payment, PaymentMethod, Visit } from "./types";

export function needsUpload(v: Visit): boolean {
  if (v.status !== "ready") return false;
  return !v.guest || !v.photo.uploaded || Boolean(v.payment && !v.payment.synced);
}

export function markPaid(v: Visit, method: PaymentMethod, amountPaise: number, newId: () => string, now = new Date()): Visit {
  if (!Number.isInteger(amountPaise) || amountPaise <= 0) throw new Error("Enter the amount first.");
  const payment: Payment = { id: v.payment?.id ?? newId(), method, amountPaise, at: now.toISOString(), voided: false, synced: false };
  return { ...v, payment };
}

export function undoPaid(v: Visit): Visit {
  return v.payment ? { ...v, payment: { ...v.payment, voided: true, synced: false } } : v;
}

export type DayTotal = { cash: number; upi: number; total: number; guests: number };

/** Money taken on this device for one event on one India-time day. */
export function dayTotal(visits: readonly Visit[], eventId: string, now = new Date()): DayTotal {
  const today = formatIstDate(now.toISOString());
  const out: DayTotal = { cash: 0, upi: 0, total: 0, guests: 0 };
  for (const v of visits) {
    const p = v.payment;
    if (v.eventId !== eventId || !p || p.voided || formatIstDate(p.at) !== today) continue;
    out[p.method] += p.amountPaise;
    out.total += p.amountPaise;
    out.guests += 1;
  }
  return out;
}

export const KEEP_UPLOADED_DAYS = 7;

/** Uploaded visits old enough to drop from the device. Anything not uploaded is never dropped. */
export function expiredVisits(visits: readonly Visit[], now = new Date()): string[] {
  const cutoff = now.getTime() - KEEP_UPLOADED_DAYS * 86_400_000;
  return visits.filter((v) => v.status === "ready" && !needsUpload(v) && new Date(v.createdAt).getTime() < cutoff).map((v) => v.id);
}
