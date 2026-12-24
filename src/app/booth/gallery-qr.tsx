"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";

/**
 * The guest's gallery link as a QR code, so they can scan it with their own
 * phone and have their photos straight away, without waiting for WhatsApp.
 */
export function GalleryQr({ url }: Readonly<{ url: string }>) {
  const [svg, setSvg] = useState<{ url: string; markup: string } | null>(null);

  useEffect(() => {
    let live = true;
    QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M" })
      .then((markup) => {
        if (live) setSvg({ url, markup });
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [url]);

  if (svg?.url !== url) return null;
  return (
    <figure className="flex w-36 shrink-0 flex-col items-center gap-1.5 rounded-2xl bg-white p-2 text-center text-black">
      <span
        role="img"
        aria-label="QR code for the guest's photos"
        className="block aspect-square w-full [&>svg]:h-full [&>svg]:w-full"
        // The markup comes from the qrcode library, built from our own link.
        dangerouslySetInnerHTML={{ __html: svg.markup }}
      />
      <figcaption className="text-xs font-semibold leading-tight">Scan with your phone camera for your photos</figcaption>
    </figure>
  );
}
