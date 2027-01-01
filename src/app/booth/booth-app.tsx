"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { printPlan, sheetFor, toPaper } from "@/lib/booth/print-plan";
import { composePrint, printImage, sharePrint } from "@/lib/booth/print";
import type { BoothEvent, Visit } from "@/lib/booth/types";
import { markPaid, needsUpload, undoPaid } from "@/lib/booth/visits";
import { processImage } from "@/lib/capture/process-image";
import { formatPhone } from "@/lib/capture/share";
import "./booth.css";
import { CameraScreen } from "./camera-screen";
import { DetailsScreen } from "./details-screen";
import { DoneScreen } from "./done-screen";
import { renderCardPng } from "./render-card";
import { TodayScreen } from "./today-screen";
import { buzz, ConfirmSheet, PrintedSheet, primaryButton } from "./ui";
import { useBooth } from "./use-booth";

const subscribeOnline = (changed: () => void) => {
  window.addEventListener("online", changed);
  window.addEventListener("offline", changed);
  return () => {
    window.removeEventListener("online", changed);
    window.removeEventListener("offline", changed);
  };
};

/** A choice remembered on this phone. */
function useStored(key: string) {
  const [value, setValue] = useState<string | null>(null);
  useEffect(() => {
    // Read after the first render so the static page and the phone agree.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setValue(localStorage.getItem(key));
  }, [key]);
  const set = (next: string) => {
    localStorage.setItem(key, next);
    setValue(next);
  };
  return [value, set] as const;
}

/** Keeps the screen on while the booth is open, where the browser allows. */
function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    const ask = async () => {
      if (document.visibilityState !== "visible") return;
      lock = (await navigator.wakeLock?.request("screen").catch(() => null)) ?? null;
    };
    void ask();
    document.addEventListener("visibilitychange", ask);
    return () => {
      document.removeEventListener("visibilitychange", ask);
      void lock?.release();
    };
  }, []);
}

export function BoothApp() {
  const booth = useBooth();
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const [eventId, setEventId] = useStored("booth-event");
  const [storedPaper, setPaper] = useStored("booth-paper");
  const [openId, setOpenId] = useState<string | null>(null);
  const [today, setToday] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  /** Guests on the sheet just sent to the printer, until the operator says it came out. */
  const [asking, setAsking] = useState<Visit[] | null>(null);
  const [removing, setRemoving] = useState<Visit | null>(null);
  useWakeLock();

  const paper = toPaper(storedPaper);
  const plan = printPlan(paper);
  const events = booth.config?.events ?? [];
  const event: BoothEvent | undefined = events.find((e) => e.id === eventId) ?? events[0];
  const mine = event ? booth.visits.filter((v) => v.eventId === event.id) : [];
  // A shot taken before a reload comes back to be finished.
  const draft = mine.find((v) => v.status === "draft");
  const open = mine.find((v) => v.id === openId && v.status === "ready");
  const waiting = booth.visits.filter(needsUpload).length;
  const unprinted = mine.filter((v) => v.status === "ready" && !v.prints).sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  // Draw one card while there's signal, so the print fonts are already on the
  // phone when there isn't. The result is thrown away.
  const warmId = event?.id;
  useEffect(() => {
    if (!event || !navigator.serviceWorker) return;
    const blank = { id: "warm-up", photo: { full: new Blob() } } as Visit;
    void navigator.serviceWorker.ready.then(() => renderCardPng(event, blank)).catch(() => undefined);
    // Once per event, not on every refresh of the same one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [warmId]);

  async function takePhoto(current: BoothEvent, file: File) {
    const processed = await processImage(file);
    URL.revokeObjectURL(processed.previewUrl);
    await booth.put({
      id: crypto.randomUUID(),
      eventId: current.id,
      organizationId: current.organizationId,
      createdAt: new Date().toISOString(),
      status: "draft",
      photo: { id: crypto.randomUUID(), full: processed.full, thumb: processed.thumb, width: processed.width, height: processed.height, uploaded: false },
      phone: "",
      name: "",
      consentAt: null,
      guest: null,
      payment: null,
      prints: 0,
      linkSentAt: null,
      error: null,
    });
  }

  async function print(current: BoothEvent, visit: Visit | undefined, how: "print" | "share") {
    setPrinting(true);
    setMessage(null);
    try {
      const sheet = sheetFor(plan, unprinted, visit);
      if (!sheet.length) return;
      const cards: Blob[] = [];
      for (const v of sheet) cards.push(await renderCardPng(current, v));
      const image = await composePrint(cards, plan);
      if (how === "print") await printImage(image, plan);
      else {
        const result = await sharePrint(image, `polaroid-${visit?.guest?.code ?? "sheet"}.jpg`);
        if (result === "cancelled") return;
        if (result === "saved") setMessage("Saved to this phone. Open it in your printer's app.");
      }
      buzz();
      // A phone can't tell a print from a cancelled print box or a paper jam.
      setAsking(sheet);
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setPrinting(false);
    }
  }

  function screen() {
    if (booth.storageError) return <Notice text={booth.storageError} />;
    if (booth.loading && !event) return <Notice text="Opening the booth…" />;
    if (!event) {
      return (
        <Notice
          text={booth.signedOut ? "Sign in to set up the booth." : online ? "No live event yet. Make one and press Go live." : "Connect once to set up the booth. After that it works without signal."}
          href={booth.signedOut ? "/login?next=/booth" : "/dashboard"}
          label={booth.signedOut ? "Sign in" : "Go to events"}
        />
      );
    }
    if (today) {
      return (
        <TodayScreen
          event={event}
          visits={booth.visits}
          onBack={() => setToday(false)}
          onOpen={(id) => {
            setOpenId(id);
            setToday(false);
          }}
          onRemove={setRemoving}
          waitingPrints={paper === "a4" ? sheetFor(plan, unprinted).length : 0}
          printing={printing}
          onPrintSheet={() => void print(event, undefined, "print")}
        />
      );
    }
    if (draft) {
      return (
        <DetailsScreen
          key={draft.id}
          event={event}
          visit={draft}
          onRetake={() => void booth.remove(draft.id)}
          onSave={(phone, name) => {
            void booth.change(draft.id, (v) => ({ ...v, status: "ready", phone, name, consentAt: new Date().toISOString() })).then(booth.sync);
            setOpenId(draft.id);
          }}
        />
      );
    }
    if (open) {
      return (
        <DoneScreen
          key={open.id}
          event={event}
          visit={open}
          siteUrl={booth.config!.siteUrl}
          online={online}
          paper={paper}
          onPaper={setPaper}
          others={sheetFor(plan, unprinted, open).length - 1}
          printing={printing}
          onPrint={(how) => void print(event, open, how)}
          onPay={(method, amount) => void booth.change(open.id, (v) => markPaid(v, method, amount, () => crypto.randomUUID())).then(booth.sync)}
          onUndoPay={() => void booth.change(open.id, undoPaid).then(booth.sync)}
          onSent={() => void booth.change(open.id, (v) => ({ ...v, linkSentAt: new Date().toISOString() }))}
          onNext={() => {
            setOpenId(null);
            setMessage(null);
          }}
        />
      );
    }
    return <CameraScreen key={event.id} event={event} onPhoto={(file) => takePhoto(event, file)} />;
  }

  return (
    <main className="booth fixed inset-0 z-40 flex flex-col gap-3 bg-black px-4 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-[calc(env(safe-area-inset-top)+10px)] text-white">
      <header className="flex items-center gap-2 text-sm">
        {/* Offline there's nowhere to leave to. */}
        {online ? (
          <a href="/dashboard" className="rounded-full bg-[var(--booth-chip)] px-3 py-1.5" aria-label="Leave the booth">
            ✕
          </a>
        ) : null}
        {events.length > 1 ? (
          <select
            value={event?.id}
            onChange={(e) => {
              setEventId(e.target.value);
              setOpenId(null);
            }}
            aria-label="Event"
            className="min-w-0 flex-1 truncate rounded-lg bg-black px-2 py-1.5"
          >
            {events.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>
        ) : (
          <span className="min-w-0 flex-1 truncate font-semibold">{event?.name ?? "Booth"}</span>
        )}
        <span role="status" className={`shrink-0 text-xs ${online && !booth.signedOut ? "text-white/60" : "text-[var(--booth-yellow)]"}`}>
          {booth.signedOut ? <a href="/login?next=/booth" className="underline">Sign in to upload</a> : online ? (waiting ? `${waiting} uploading` : "All saved") : `No signal · ${waiting} saved here`}
        </span>
        {event ? (
          <button type="button" onClick={() => setToday(!today)} className="shrink-0 rounded-full bg-[var(--booth-chip)] px-3 py-1.5">
            {today ? "Camera" : "Today"}
          </button>
        ) : null}
      </header>
      {message ? <p role="alert" className="rounded-lg bg-[var(--booth-chip)] px-3 py-2 text-sm">{message}</p> : null}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">{screen()}</div>
      {asking ? (
        <PrintedSheet
          guests={asking.map((v) => v.name || formatPhone(v.phone))}
          onPrinted={() => {
            for (const v of asking) void booth.change(v.id, (x) => ({ ...x, prints: x.prints + 1 }));
            setAsking(null);
          }}
          onFailed={() => setAsking(null)}
        />
      ) : null}
      {removing ? (
        <ConfirmSheet
          title={needsUpload(removing) ? "Not uploaded yet" : "Remove this guest?"}
          body={needsUpload(removing) ? "Removing them loses their photo and payment for good." : "They stay on your account. Only this phone forgets them."}
          action="Remove"
          onCancel={() => setRemoving(null)}
          onConfirm={() => {
            void booth.remove(removing.id);
            setRemoving(null);
          }}
        />
      ) : null}
    </main>
  );
}

function Notice({ text, href, label }: Readonly<{ text: string; href?: string; label?: string }>) {
  return (
    <div className="m-auto flex max-w-sm flex-col items-center gap-4 text-center">
      <p>{text}</p>
      {href ? (
        <a href={href} className={`${primaryButton} px-6 py-3`}>
          {label}
        </a>
      ) : null}
    </div>
  );
}
