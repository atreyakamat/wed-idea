"use client";

import { useEffect, useMemo } from "react";
import { PolaroidCard } from "@/components/polaroid/polaroid-card";
import type { BoothEvent, Visit } from "@/lib/booth/types";
import { resolveTheme } from "@/lib/polaroid/theme";
import { StripPreview } from "./strip-preview";

function useBlobUrl(blob: Blob) {
  const url = useMemo(() => URL.createObjectURL(blob), [blob]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return url;
}

type Props = Readonly<{ event: BoothEvent; visit: Visit; className?: string }>;

/** What this visit prints as: its polaroid, or its strip. */
export function CardPreview(props: Props) {
  return props.visit.strip ? <StripPreview {...props} /> : <PolaroidPreview {...props} />;
}

function PolaroidPreview({ event, visit, className }: Props) {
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
