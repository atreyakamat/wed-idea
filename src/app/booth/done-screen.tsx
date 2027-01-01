"use client";

import { useState } from "react";
import { formatOf, PAPER_LABELS, type Paper } from "@/lib/booth/print-plan";
import type { BoothEvent, PaymentMethod, Visit } from "@/lib/booth/types";
import { allUploaded } from "@/lib/booth/visits";
import { formatPhone, galleryUrl, whatsappLink, whatsappMessage } from "@/lib/capture/share";
import { formatInr, rupeesToPaise } from "@/lib/domain/money";
import { CardPreview } from "./card-preview";
import { GalleryQr } from "./gallery-qr";
import { buzz, panel, primaryButton, quietButton, Steps } from "./ui";

type Props = {
  event: BoothEvent;
  visit: Visit;
  siteUrl: string;
  /** Whether the phone has signal now. */
  online: boolean;
  paper: Paper;
  onPaper: (paper: Paper) => void;
  /** How many other waiting guests share this guest's A4 sheet. */
  others: number;
  printing: boolean;
  onPrint: (how: "print" | "share") => void;
  onPay: (method: PaymentMethod, amountPaise: number) => void;
  onUndoPay: () => void;
  onSent: () => void;
  onNext: () => void;
};

const secondary = `${quietButton} border border-white/20 px-5 py-3 text-sm`;

function uploadState(visit: Visit, online: boolean): string {
  if (visit.error) return `Not uploaded: ${visit.error}`;
  if (visit.guest && allUploaded(visit)) return `Uploaded · code ${visit.guest.code}`;
  return online ? "Uploading…" : "Saved on this phone. It uploads when there's signal.";
}

/** Print, take the money, send the link. */
export function DoneScreen({ event, visit, siteUrl, online, paper, onPaper, others, printing, onPrint, onPay, onUndoPay, onSent, onNext }: Readonly<Props>) {
  const [amount, setAmount] = useState(event.printPricePaise ? String(event.printPricePaise / 100) : "");
  const paid = visit.payment && !visit.payment.voided ? visit.payment : null;
  const paise = rupeesToPaise(amount);
  const link = visit.guest && allUploaded(visit) ? galleryUrl(siteUrl, visit.guest.accessToken) : null;

  return (
    <div className="booth-in mx-auto flex w-full max-w-md flex-col items-center gap-4">
      <Steps current={2} />
      {/* Once uploaded, the guest can scan their link while the print is made. */}
      <div className="flex items-center justify-center gap-4">
        <CardPreview event={event} visit={visit} className={`${visit.strip ? "h-64 w-auto" : link ? "w-32" : "w-40"} shrink-0 shadow-2xl`} />
        {link ? <GalleryQr url={link} /> : null}
      </div>
      <p className="text-center text-sm text-white/80">
        {visit.name || formatPhone(visit.phone)}
        <span role="status" className={`mt-1 block ${visit.error ? "text-[var(--booth-red)]" : ""}`}>
          {uploadState(visit, online)}
        </span>
      </p>

      <section className={panel}>
        <label className="flex items-center justify-between gap-3 text-sm">
          Paper
          <select value={paper} onChange={(e) => onPaper(e.target.value as Paper)} className="rounded-lg bg-black px-3 py-2">
            {Object.entries(PAPER_LABELS[formatOf(visit)]).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <div className="mt-3 flex gap-2">
          <button type="button" disabled={printing} onClick={() => onPrint("print")} className={`${primaryButton} flex-1 py-4 text-lg`}>
            {printing ? "Preparing…" : `${visit.prints ? "Print again" : "Print"}${others ? ` with ${others} waiting` : ""}`}
          </button>
          <button type="button" disabled={printing} onClick={() => onPrint("share")} className={secondary}>
            Printer app
          </button>
        </div>
        <p className="mt-2 text-xs text-white/60">In the print box, pick the same paper size at 100%. If it looks wrong, use Printer app.</p>
      </section>

      <section className={panel}>
        {paid ? (
          <div className="flex items-center justify-between gap-3">
            <p className="font-semibold">
              Paid {formatInr(paid.amountPaise)} by {paid.method === "upi" ? "UPI" : "cash"} ✓
            </p>
            <button type="button" onClick={onUndoPay} className="text-sm underline">
              Undo
            </button>
          </div>
        ) : (
          <>
            <label className="flex items-center justify-between gap-3 text-sm">
              Amount (₹)
              <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className="w-32 rounded-lg bg-black px-3 py-2 text-right text-lg" />
            </label>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button type="button" disabled={!paise} onClick={() => {
                if (paise) { buzz(); onPay("cash", paise); }
              }} className={secondary}>
                Paid cash
              </button>
              <button type="button" disabled={!paise} onClick={() => {
                if (paise) { buzz(); onPay("upi", paise); }
              }} className={secondary}>
                Paid UPI
              </button>
            </div>
          </>
        )}
      </section>

      {link ? (
        <a
          href={whatsappLink(visit.phone, whatsappMessage({ guestName: visit.name || null, coupleNames: event.name, url: link, expiresAt: event.galleryExpiresAt, eventType: event.type }))}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onSent}
          className="w-full rounded-full bg-[#25D366] py-3 text-center font-semibold text-[#073b1d]"
        >
          {visit.linkSentAt ? "Send on WhatsApp again" : "Send on WhatsApp"}
        </a>
      ) : (
        <p className="text-center text-xs text-white/60">The QR code and WhatsApp link appear once {visit.strip ? "these photos have" : "this photo has"} uploaded. You can send it later from Today.</p>
      )}

      <button type="button" onClick={onNext} className="w-full shrink-0 rounded-full border-2 border-[var(--booth-yellow)] py-4 text-lg font-semibold text-[var(--booth-yellow)]">
        Next guest
      </button>
    </div>
  );
}
