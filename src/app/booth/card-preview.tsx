"use client";

import { useEffect, useMemo } from "react";
import { PolaroidCard } from "@/components/polaroid/polaroid-card";
import type { BoothEvent, Visit } from "@/lib/booth/types";
import { resolveTheme } from "@/lib/polaroid/theme";

function useBlobUrl(blob: Blob) {
  const url = useMemo(() => URL.createObjectURL(blob), [blob]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return url;
}

export function CardPreview({ event, visit, className }: Readonly<{ event: BoothEvent; visit: Visit; className?: string }>) {
  const url = useBlobUrl(visit.photo.thumb);
  const { template, palette, text, filterId } = resolveTheme(event.theme);
  return (
    <PolaroidCard
      uid={`preview-${visit.id}`}
      template={template}
      palette={palette}
      text={text}
      filterId={filterId}
      photoHref={url}
      className={className}
    />
  );
}
