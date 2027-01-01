"use client";

import { useEffect, useRef, useState } from "react";
import type { StripSetup } from "@/lib/booth/strip";
import type { BoothEvent, Visit } from "@/lib/booth/types";
import { allUploaded } from "@/lib/booth/visits";
import { galleryUrl } from "@/lib/capture/share";
import { formatInr } from "@/lib/domain/money";
import { DetailsScreen } from "./details-screen";
import { GalleryQr } from "./gallery-qr";
import { StripCamera } from "./strip-camera";
import { StripPreview } from "./strip-preview";
import { primaryButton, quietButton } from "./ui";

/** How long a screen waits for a guest who walked away. */
const AWAY_MS = 60_000;
const THANKS_MS = 20_000;
const HOLD_MS = 1500;

type Props = {
  event: BoothEvent;
  setup: StripSetup;
  siteUrl: string;
  /** Photos taken, number not in yet. */
  draft: Visit | undefined;
  /** The guest who just saved their number. */
  open: Visit | undefined;
  printing: boolean;
  onPhotos: (files: File[]) => Promise<void>;
  onDiscard: (v: Visit) => void;
  onSave: (v: Visit, phone: string, name: string) => void;
  /** Opens the print box. False if nothing could be sent to it. */
  onPrint: (v: Visit) => Promise<boolean>;
  onPrinted: (v: Visit) => void;
  onNext: () => void;
  onExit: () => void;
};

/** Calls `away` after `ms` with no touch or typing on the screen. */
function useAway(ms: number, away: () => void) {
  const latest = useRef(away);
  useEffect(() => {
    latest.current = away;
  });
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const restart = () => {
      clearTimeout(timer);
      timer = setTimeout(() => latest.current(), ms);
    };
    restart();
    window.addEventListener("pointerdown", restart);
    window.addEventListener("keydown", restart);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointerdown", restart);
      window.removeEventListener("keydown", restart);
    };
  }, [ms]);
}

/** Leaves booth mode only after a long press, so a guest can't do it by accident. */
function StaffButton({ onExit }: Readonly<{ onExit: () => void }>) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [holding, setHolding] = useState(false);
  const stop = () => {
    clearTimeout(timer.current);
    setHolding(false);
  };
  const start = () => {
    clearTimeout(timer.current);
    setHolding(true);
    timer.current = setTimeout(onExit, HOLD_MS);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <button
      type="button"
      aria-label="Staff: press and hold to leave booth mode"
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onKeyDown={(e) => {
        if (e.key === "Enter" && !e.repeat) start();
      }}
      onKeyUp={stop}
      onContextMenu={(e) => e.preventDefault()}
      className="relative select-none overflow-hidden rounded-full bg-[var(--booth-chip)] px-4 py-2 text-xs text-white/60 [touch-action:none]"
    >
      {holding ? <span aria-hidden className="booth-hold absolute inset-0 bg-white/30" /> : null}
      <span className="relative">Staff</span>
    </button>
  );
}

/** The strip, before the guest gives their number. */
function Review({ event, visit, onAgain, onKeep }: Readonly<{ event: BoothEvent; visit: Visit; onAgain: () => void; onKeep: () => void }>) {
  useAway(AWAY_MS, onAgain);
  return (
    <div className="booth-in flex min-h-0 flex-1 flex-col items-center gap-4">
      <StripPreview event={event} visit={visit} className="min-h-0 w-auto flex-1 shadow-2xl" />
      <div className="flex w-full max-w-md gap-3">
        <button type="button" onClick={onAgain} className={`${quietButton} flex-1 py-5`}>
          Take again
        </button>
        <button type="button" onClick={onKeep} className={`${primaryButton} flex-[1.6] py-5 text-xl`}>
          Keep it
        </button>
      </div>
    </div>
  );
}

function Details({ event, visit, onAgain, onSave }: Readonly<{ event: BoothEvent; visit: Visit; onAgain: () => void; onSave: (phone: string, name: string) => void }>) {
  // Nobody agreed to keep these photos, so they go when the guest does.
  useAway(AWAY_MS, onAgain);
  return <DetailsScreen event={event} visit={visit} self onRetake={onAgain} onSave={onSave} />;
}

/** Print, ask whether it came out, say thanks. */
function Finish({ event, visit, setup, siteUrl, printing, onPrint, onPrinted, onNext }: Readonly<Pick<Props, "event" | "setup" | "siteUrl" | "printing" | "onNext"> & { visit: Visit; onPrint: () => Promise<boolean>; onPrinted: () => void }>) {
  const [stage, setStage] = useState<"ready" | "asking" | "thanks" | "help">(setup.printNow ? "ready" : "thanks");
  const over = stage === "thanks" || stage === "help";
  useAway(over ? THANKS_MS : AWAY_MS, onNext);
  const link = visit.guest && allUploaded(visit) ? galleryUrl(siteUrl, visit.guest.accessToken) : null;

  const says = {
    ready: ["Your strip is ready", null],
    asking: ["Did your strip come out?", null],
    thanks: setup.printNow ? ["Enjoy your strip!", "Cut down the middle and share the other half."] : ["All done!", "Collect your strip from the staff."],
    help: ["Please call the staff", "Your photos are safe. They can print your strip again."],
  }[stage];

  return (
    <div className="booth-in flex min-h-0 flex-1 flex-col items-center justify-center gap-5 text-center">
      <div className="flex min-h-0 items-center justify-center gap-4">
        <StripPreview event={event} visit={visit} className="h-96 max-h-full w-auto shadow-2xl" />
        {link ? <GalleryQr url={link} /> : null}
      </div>
      <div role="status">
        <p className="text-2xl font-semibold">{says[0]}</p>
        {says[1] ? <p className="mt-1 text-white/70">{says[1]}</p> : null}
      </div>
      {stage === "ready" ? (
        <button
          type="button"
          disabled={printing}
          onClick={() => void onPrint().then((sent) => setStage(sent ? "asking" : "help"))}
          className={`${primaryButton} w-full max-w-md py-5 text-xl`}
        >
          {printing ? "Preparing…" : "Print my strip"}
        </button>
      ) : stage === "asking" ? (
        <div className="flex w-full max-w-md gap-3">
          <button type="button" onClick={() => setStage("help")} className={`${quietButton} flex-1 py-5 text-lg`}>
            No
          </button>
          <button
            type="button"
            onClick={() => {
              onPrinted();
              setStage("thanks");
            }}
            className={`${primaryButton} flex-[1.6] py-5 text-xl`}
          >
            Yes
          </button>
        </div>
      ) : (
        <button type="button" onClick={onNext} className={`${quietButton} w-full max-w-md py-5 text-lg`}>
          Done
        </button>
      )}
    </div>
  );
}

/** The booth in the guests' hands: Start, a strip, their number, a print. */
export function BoothMode({ event, setup, siteUrl, draft, open, printing, onPhotos, onDiscard, onSave, onPrint, onPrinted, onNext, onExit }: Readonly<Props>) {
  /** The draft whose strip the guest chose to keep. */
  const [kept, setKept] = useState<string | null>(null);
  const price = setup.printNow && setup.payment !== "none" && event.printPricePaise ? formatInr(event.printPricePaise) : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <header className="flex items-center gap-3">
        <StaffButton onExit={onExit} />
        <span className="min-w-0 flex-1 truncate text-center font-semibold">{event.name}</span>
        <span className="min-w-14 text-right text-sm text-white/70">{price}</span>
      </header>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {draft && kept !== draft.id ? (
          <Review key={draft.id} event={event} visit={draft} onAgain={() => onDiscard(draft)} onKeep={() => setKept(draft.id)} />
        ) : draft ? (
          <Details key={draft.id} event={event} visit={draft} onAgain={() => onDiscard(draft)} onSave={(phone, name) => onSave(draft, phone, name)} />
        ) : open ? (
          <Finish key={open.id} event={event} visit={open} setup={setup} siteUrl={siteUrl} printing={printing} onPrint={() => onPrint(open)} onPrinted={() => onPrinted(open)} onNext={onNext} />
        ) : (
          <StripCamera kiosk setup={setup} onPhotos={onPhotos} />
        )}
      </div>
    </div>
  );
}
