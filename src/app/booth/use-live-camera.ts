"use client";

import { useEffect, useRef, useState } from "react";

/** A still from the video, as large as the camera gives. */
export async function grabFrame(video: HTMLVideoElement): Promise<File> {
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

/** The phone's camera, running for as long as the screen shows it. */
export function useLiveCamera(facing: "user" | "environment") {
  const video = useRef<HTMLVideoElement>(null);
  const [cameraError, setCameraError] = useState(false);
  const [ready, setReady] = useState(false);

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

  return { video, cameraError, ready, onReady: () => setReady(true) };
}
