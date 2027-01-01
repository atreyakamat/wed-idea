"use client";

import { useEffect, useState } from "react";
import { photoAspect, type StripSetup } from "@/lib/booth/strip";
import { buzz, primaryButton, quietButton, Steps } from "./ui";
import { grabFrame, useLiveCamera } from "./use-live-camera";

/** Time to change pose between photos, before the next countdown. */
const POSE_MS = 900;

type Props = {
  setup: StripSetup;
  /** Booth mode: one big Start button and words for the guest, not staff. */
  kiosk?: boolean;
  onFlip?: () => void;
  onPhotos: (files: File[]) => Promise<void>;
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Live camera that takes a whole strip from one tap. */
export function StripCamera({ setup, kiosk = false, onFlip, onPhotos }: Readonly<Props>) {
  const { shots, countdown, facing } = setup;
  const { video, cameraError, ready, onReady } = useLiveCamera(facing);
  const [running, setRunning] = useState(false);
  const [shot, setShot] = useState(0);
  const [count, setCount] = useState<number | null>(null);
  const [flash, setFlash] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!running) return;
    let stopped = false;
    const take = async () => {
      const files: File[] = [];
      for (let i = 0; i < shots; i++) {
        setShot(i + 1);
        if (i) await wait(POSE_MS);
        for (let s = countdown; s > 0; s--) {
          if (stopped) return;
          setCount(s);
          buzz(30);
          await wait(1000);
        }
        setCount(null);
        if (stopped || !video.current) return;
        files.push(await grabFrame(video.current));
        buzz(80);
        setFlash((n) => n + 1);
      }
      setBusy(true);
      await onPhotos(files);
    };
    take()
      .catch((e: Error) => {
        if (!stopped) setError(e.message);
      })
      .finally(() => {
        if (stopped) return;
        setRunning(false);
        setBusy(false);
        setCount(null);
        setShot(0);
      });
    return () => {
      stopped = true;
    };
    // One run per tap; the setup can't change while it runs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);

  const start = () => {
    setError(null);
    setRunning(true);
  };

  return (
    <div className="booth-in flex flex-1 flex-col items-center gap-3">
      {kiosk ? null : <Steps current={0} />}
      {flash ? <span key={flash} aria-hidden className="booth-flash pointer-events-none fixed inset-0 z-50 bg-white opacity-0" /> : null}
      <div className="relative flex min-h-0 w-full flex-1 items-center justify-center [container-type:size]">
        {/* The same shape as the photos on the strip, so what they see is what prints. */}
        <div className="relative overflow-hidden rounded-3xl bg-[var(--booth-chip)]" style={{ width: `min(100cqw, ${100 * photoAspect(shots)}cqh)`, aspectRatio: photoAspect(shots) }}>
          {cameraError ? null : (
            <video ref={video} autoPlay playsInline muted onLoadedData={onReady} aria-label="Camera preview" className="h-full w-full object-cover" style={{ transform: facing === "user" ? "scaleX(-1)" : undefined }} />
          )}
          {count !== null ? (
            <span role="status" className="absolute inset-0 flex items-center justify-center text-9xl font-semibold text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.8)]">
              {count}
            </span>
          ) : null}
        </div>
      </div>

      <ol className="flex gap-2" aria-label="Photos taken">
        {Array.from({ length: shots }, (_, i) => (
          <li key={i} className={`h-2.5 w-8 rounded-full ${busy || i < shot - 1 ? "bg-[var(--booth-yellow)]" : i === shot - 1 ? "bg-white" : "bg-[var(--booth-chip)]"}`} />
        ))}
      </ol>
      <p role="status" className={`text-center ${kiosk ? "text-lg" : "text-sm text-white/70"}`}>
        {busy ? "Making your strip…" : shot ? `Photo ${shot} of ${shots}. ${count === null ? "New pose!" : "Look at the camera"}` : `Takes ${shots} photos, ${countdown} seconds apart`}
      </p>
      {error ? <p role="alert" className="text-sm text-[var(--booth-red)]">{error}</p> : null}
      {cameraError ? <p className="max-w-sm text-center text-sm text-white/80">{kiosk ? "The camera isn't available. Please call the staff." : "The live camera isn't available. Allow camera access for this site. Strips need it."}</p> : null}

      {kiosk ? (
        <button type="button" onClick={start} disabled={running || !ready || cameraError} className={`${primaryButton} booth-start h-40 w-40 shrink-0 text-3xl`}>
          START
        </button>
      ) : (
        <div className="flex w-full max-w-md items-center gap-3">
          <button type="button" onClick={onFlip} disabled={running || cameraError} aria-label="Switch camera" className={`${quietButton} px-5 py-5 text-sm`}>
            Flip
          </button>
          <button type="button" onClick={start} disabled={running || !ready || cameraError} className={`${primaryButton} flex-1 py-5 text-xl`}>
            {busy ? "Saving…" : "Take strip"}
          </button>
        </div>
      )}
    </div>
  );
}
