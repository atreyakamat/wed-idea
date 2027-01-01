"use client";

import { useEffect, useMemo } from "react";
import { StripCard } from "@/components/polaroid/strip-card";
import { stripPalette, type Shots } from "@/lib/booth/strip";
import type { BoothEvent, Visit } from "@/lib/booth/types";
import { photosOf } from "@/lib/booth/visits";
import { resolveTheme } from "@/lib/polaroid/theme";

/** What StripCard needs, from the event's design and this visit's theme. */
export function stripProps(event: BoothEvent, visit: Visit) {
  const { palette, text, filterId } = resolveTheme(event.theme);
  const theme = visit.strip!;
  return { theme, shots: photosOf(visit).length as Shots, palette: stripPalette(theme, palette), text, filterId };
}

export function StripPreview({ event, visit, className }: Readonly<{ event: BoothEvent; visit: Visit; className?: string }>) {
  const { photo, more } = visit;
  const hrefs = useMemo(() => [photo, ...(more ?? [])].map((p) => URL.createObjectURL(p.thumb)), [photo, more]);
  useEffect(() => () => hrefs.forEach((h) => URL.revokeObjectURL(h)), [hrefs]);
  return <StripCard uid={`preview-${visit.id}`} {...stripProps(event, visit)} photoHrefs={hrefs} className={className} />;
}
