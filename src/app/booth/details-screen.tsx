"use client";

import { useState } from "react";
import type { BoothEvent, Visit } from "@/lib/booth/types";
import { normalizePhone } from "@/lib/domain/phone";
import { formatIstDate } from "@/lib/events/time";
import { CardPreview } from "./card-preview";
import { primaryButton, quietButton, Steps } from "./ui";

const input = "w-full rounded-2xl border border-white/20 bg-[var(--booth-chip)] px-4 py-3 text-xl outline-none focus:border-[var(--booth-yellow)]";

/** The shot, then the guest's number and consent. */
export function DetailsScreen({
  event,
  visit,
  onRetake,
  onSave,
}: Readonly<{ event: BoothEvent; visit: Visit; onRetake: () => void; onSave: (phone: string, name: string) => void }>) {
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<{ phone?: string; consent?: string }>({});

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const normal = normalizePhone(phone);
    const next = {
      phone: normal ? undefined : "Enter a WhatsApp number, like 98123 45678",
      consent: consent ? undefined : "The guest needs to agree first",
    };
    setErrors(next);
    if (normal && consent) onSave(normal, name.trim().slice(0, 120));
  }

  return (
    <div className="booth-in mx-auto flex w-full max-w-md flex-col items-center gap-4">
      <Steps current={1} />
      <CardPreview event={event} visit={visit} className="w-52 shrink-0 shadow-2xl" />
      <button type="button" onClick={onRetake} className={`${quietButton} px-6 py-2.5 text-sm`}>
        Retake
      </button>
      <form onSubmit={submit} noValidate className="flex w-full flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm">
          Guest&apos;s WhatsApp number
          <input className={input} type="tel" inputMode="tel" autoComplete="off" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98123 45678" />
          {errors.phone ? <span className="text-[var(--booth-red)]">{errors.phone}</span> : null}
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Name (optional)
          <input className={input} autoComplete="off" maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="flex items-start gap-3 rounded-xl bg-white/10 p-3 text-sm">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0" />
          <span>
            The guest agrees to get their photo on WhatsApp, and for us to keep it until {formatIstDate(event.galleryExpiresAt)}. Their number is used only for this.{" "}
            <a href="/privacy" target="_blank" rel="noopener noreferrer" className="underline">
              Privacy
            </a>
            {errors.consent ? <span className="mt-1 block text-[var(--booth-red)]">{errors.consent}</span> : null}
          </span>
        </label>
        <button type="submit" className={`${primaryButton} py-4 text-lg`}>
          Save guest
        </button>
      </form>
    </div>
  );
}
