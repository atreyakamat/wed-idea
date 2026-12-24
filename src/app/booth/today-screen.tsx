"use client";

import type { BoothEvent, Visit } from "@/lib/booth/types";
import { dayTotal, needsUpload } from "@/lib/booth/visits";
import { formatPhone } from "@/lib/capture/share";
import { formatInr } from "@/lib/domain/money";
import { formatIstTime } from "@/lib/events/time";
import { panel, primaryButton, quietButton } from "./ui";

/** Everyone on this phone for this event, and today's money. */
export function TodayScreen({
  event,
  visits,
  onOpen,
  onRemove,
  onBack,
  waitingPrints,
  printing,
  onPrintSheet,
}: Readonly<{
  event: BoothEvent;
  visits: Visit[];
  onOpen: (id: string) => void;
  onRemove: (v: Visit) => void;
  onBack: () => void;
  /** Guests not yet printed, when printing on A4. */
  waitingPrints: number;
  printing: boolean;
  onPrintSheet: () => void;
}>) {
  const total = dayTotal(visits, event.id);
  const list = visits.filter((v) => v.eventId === event.id && v.status === "ready").sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <div className="booth-in mx-auto flex w-full max-w-md flex-col gap-3">
      <section className={panel}>
        <p className="text-sm text-white/70">Taken today on this phone</p>
        <p className="font-mono text-4xl font-semibold text-[var(--booth-yellow)]">{formatInr(total.total)}</p>
        <p className="text-sm text-white/70">
          Cash {formatInr(total.cash)} · UPI {formatInr(total.upi)} · {total.guests} paid
        </p>
      </section>
      {waitingPrints ? (
        <button type="button" onClick={onPrintSheet} disabled={printing} className={`${primaryButton} py-4 text-lg`}>
          {printing ? "Preparing…" : `Print A4 sheet (${waitingPrints} waiting)`}
        </button>
      ) : null}
      <button type="button" onClick={onBack} className={`${quietButton} py-3`}>
        Back to camera
      </button>
      {list.length ? (
        <ul className="divide-y divide-white/10">
          {list.map((v) => (
            <li key={v.id} className="flex items-center gap-3 py-3">
              <button type="button" onClick={() => onOpen(v.id)} className="min-w-0 flex-1 text-left">
                <span className="block truncate font-medium">{v.name || formatPhone(v.phone)}</span>
                <span className={`block text-xs ${v.error ? "text-[var(--booth-red)]" : "text-white/60"}`}>
                  {formatIstTime(v.createdAt)} · {v.payment && !v.payment.voided ? "paid" : "not paid"} · {v.prints ? "printed" : "not printed"} ·{" "}
                  {v.error ?? (needsUpload(v) ? "waiting to upload" : v.linkSentAt ? "link sent" : "link not sent")}
                </span>
              </button>
              <button type="button" onClick={() => onRemove(v)} className="shrink-0 text-xs text-white/60 underline">
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-center text-sm text-white/60">No guests yet.</p>
      )}
    </div>
  );
}
