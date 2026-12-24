"use client";

import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { PolaroidCard } from "@/components/polaroid/polaroid-card";
import type { BoothEvent, Visit } from "@/lib/booth/types";
import { exportPolaroidPng } from "@/lib/gallery/export-polaroid";
import { resolveTheme } from "@/lib/polaroid/theme";

/** Draws one visit's card at 300 dpi from the full-size photo, with no signal needed. */
export async function renderCardPng(event: BoothEvent, visit: Visit): Promise<Blob> {
  const { template, palette, text, filterId } = resolveTheme(event.theme);
  const photoUrl = URL.createObjectURL(visit.photo.full);
  const holder = document.createElement("div");
  holder.style.cssText = "position:fixed;left:-10000px;top:0;width:54mm;height:86mm";
  holder.setAttribute("aria-hidden", "true");
  document.body.appendChild(holder);
  const root = createRoot(holder);
  try {
    flushSync(() =>
      root.render(
        <PolaroidCard uid={`print-${visit.id}`} template={template} palette={palette} text={text} filterId={filterId} photoHref={photoUrl} />,
      ),
    );
    await document.fonts.ready;
    const svg = holder.querySelector("svg");
    if (!svg) throw new Error("Couldn't draw the polaroid.");
    return await exportPolaroidPng(svg);
  } finally {
    root.unmount();
    holder.remove();
    URL.revokeObjectURL(photoUrl);
  }
}
