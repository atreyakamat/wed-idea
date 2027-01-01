"use client";

import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { PolaroidCard } from "@/components/polaroid/polaroid-card";
import { StripCard } from "@/components/polaroid/strip-card";
import { STRIP_HEIGHT_MM, STRIP_WIDTH_MM } from "@/lib/booth/strip";
import type { BoothEvent, Visit } from "@/lib/booth/types";
import { photosOf } from "@/lib/booth/visits";
import { exportPolaroidPng } from "@/lib/gallery/export-polaroid";
import { resolveTheme } from "@/lib/polaroid/theme";
import { CARD_HEIGHT_MM, CARD_WIDTH_MM } from "@/lib/polaroid/types";
import { stripProps } from "./strip-preview";

/** Draws a card at 300 dpi off screen, with no signal needed. */
async function draw(card: React.ReactNode, widthMm: number, heightMm: number): Promise<Blob> {
  const holder = document.createElement("div");
  holder.style.cssText = `position:fixed;left:-10000px;top:0;width:${widthMm}mm;height:${heightMm}mm`;
  holder.setAttribute("aria-hidden", "true");
  document.body.appendChild(holder);
  const root = createRoot(holder);
  try {
    flushSync(() => root.render(card));
    await document.fonts.ready;
    const svg = holder.querySelector("svg");
    if (!svg) throw new Error("Couldn't draw the print.");
    return await exportPolaroidPng(svg, widthMm, heightMm);
  } finally {
    root.unmount();
    holder.remove();
  }
}

/** One visit's polaroid, from the full-size photo, or its strip. */
export async function renderCardPng(event: BoothEvent, visit: Visit): Promise<Blob> {
  // A strip photo prints 41 mm wide, which the 900 px copy covers at 300 dpi.
  const urls = (visit.strip ? photosOf(visit).map((p) => p.thumb) : [visit.photo.full]).map((b) => URL.createObjectURL(b));
  try {
    if (visit.strip) return await draw(<StripCard uid={`print-${visit.id}`} {...stripProps(event, visit)} photoHrefs={urls} />, STRIP_WIDTH_MM, STRIP_HEIGHT_MM);
    const { template, palette, text, filterId } = resolveTheme(event.theme);
    return await draw(
      <PolaroidCard uid={`print-${visit.id}`} template={template} palette={palette} text={text} filterId={filterId} photoHref={urls[0]} />,
      CARD_WIDTH_MM,
      CARD_HEIGHT_MM,
    );
  } finally {
    urls.forEach((u) => URL.revokeObjectURL(u));
  }
}
