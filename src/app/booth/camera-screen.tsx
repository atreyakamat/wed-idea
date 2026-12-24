"use client";

import { useEffect, useRef, useState } from "react";
import { PolaroidCard } from "@/components/polaroid/polaroid-card";
import type { BoothEvent } from "@/lib/booth/types";
import { CARD_HEIGHT_MM, CARD_WIDTH_MM } from "@/lib/polaroid/types";
import { resolveTheme } from "@/lib/polaroid/theme";
import { buzz, primaryButton, quietButton, Steps } from "./ui";

const COUNTDOWN = 3;

const pct = (part: number, whole: number) => `${(part / whole) * 100}%`;

/** A still from the video, as large as the camera gives. */
async function grabFrame(video: HTMLVideoElement): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx || !canvas.width) throw new Error("The camera isn't ready yet.");
  ctx.drawImage(video, 0, 0);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.95));
  if (!blob) throw new Error("Couldn't take the photo.");
  return new File([blob], "booth.jpg", { type: "image/jpeg" });
}

/** Live camera inside the event's polaroid frame, with a countdown. */
export function CameraScreen({ event, onPhoto }: Readonly<{ event: BoothEvent; onPhoto: (file: File) => Promise<void> }>) {
  const { template, palette, text, filterId } = resolveTheme(event.theme);
  const { photo } = template;
  const video = useRef<HTMLVideoElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [facing, setFacing] = useState<"user" | "environment">("user");
  const [cameraError, setCameraError] = useState(false);
  const [ready, setReady] = useState(false);
  const [count, setCount] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState(false);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let closed = false;
    const open = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: facing, width: { ideal: 2400 }, height: { ideal: 1800 } },
        });
        if (closed) return stream.getTracks().forEach((t) => t.stop());
        if (video.current) video.current.srcObject = stream;
        setCameraError(false);
      } catch {
        if (!closed) setCameraError(true);
      }
    };
    void open();
    return () => {
      closed = true;
      setReady(false);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [facing]);

  async function keep(file: () => Promise<File>) {
    setBusy(true);
    setError(null);
    try {
      await onPhoto(await file());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (count === null) return;
    const timer = setTimeout(() => {
      buzz(count > 1 ? 30 : 80);
      if (count > 1) return setCount(count - 1);
      setFlash(true);
      setCount(null);
      const source = video.current;
      if (source) void keep(() => grabFrame(source));
    }, 1000);
    return () => clearTimeout(timer);
    // `keep` only reads the latest props and state setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count]);

  return (
    <div className="booth-in flex flex-1 flex-col items-center gap-3">
      <Steps current={0} />
      {flash ? <span aria-hidden className="booth-flash pointer-events-none fixed inset-0 z-50 bg-white" onAnimationEnd={() => setFlash(false)} /> : null}
      <div className="relative flex min-h-0 w-full flex-1 items-center justify-center [container-type:size]">
        <div className="relative" style={{ width: `min(100cqw, ${(100 * CARD_WIDTH_MM) / CARD_HEIGHT_MM}cqh)`, aspectRatio: `${CARD_WIDTH_MM} / ${CARD_HEIGHT_MM}` }}>
          <PolaroidCard uid="booth-live" template={template} palette={palette} text={text} filterId={filterId} className="h-full w-full" />
          {cameraError ? null : (
            <video
              ref={video}
              autoPlay
              playsInline
              muted
              onLoadedData={() => setReady(true)}
              aria-label="Camera preview"
              className="absolute object-cover"
              style={{
                left: pct(photo.x, CARD_WIDTH_MM),
                top: pct(photo.y, CARD_HEIGHT_MM),
                width: pct(photo.w, CARD_WIDTH_MM),
                height: pct(photo.h, CARD_HEIGHT_MM),
                transform: `rotate(${photo.rotate ?? 0}deg)${facing === "user" ? " scaleX(-1)" : ""}`,
              }}
            />
          )}
          {count !== null ? (
            <span role="status" className="absolute inset-0 flex items-center justify-center text-9xl font-semibold text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.8)]">
              {count}
            </span>
          ) : null}
        </div>
      </div>

      <p role="status" className="text-sm text-white/70">
        {count !== null ? "Look at the camera and smile" : busy ? "Developing…" : "Frame your guest, then tap Take photo"}
      </p>
      {error ? <p role="alert" className="text-sm text-[var(--booth-red)]">{error}</p> : null}
      {cameraError ? <p className="max-w-sm text-center text-sm text-white/80">The live camera isn&apos;t available. Allow camera access for this site, or use the phone&apos;s camera below.</p> : null}

      <div className="flex w-full max-w-md items-center gap-3">
        {cameraError ? null : (
          <button type="button" onClick={() => setFacing(facing === "user" ? "environment" : "user")} disabled={busy || count !== null} aria-label="Switch camera" className={`${quietButton} px-5 py-5 text-sm`}>
            Flip
          </button>
        )}
        <button
          type="button"
          onClick={() => (cameraError ? fileInput.current?.click() : setCount(COUNTDOWN))}
          disabled={busy || count !== null || (!cameraError && !ready)}
          className={`${primaryButton} flex-1 py-5 text-xl`}
        >
          {busy ? "Saving…" : "Take photo"}
        </button>
      </div>
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        aria-label="Use the phone camera"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void keep(async () => file);
        }}
      />
    </div>
  );
}
