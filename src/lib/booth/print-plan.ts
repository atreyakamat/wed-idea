// Where mini polaroids go on paper. Any printer the phone can print to works;
// these are the sizes a small photo printer (postcard, card) and a home inkjet take.
import { A4_HEIGHT_MM, A4_WIDTH_MM, computeSheetLayout, type SheetSlot } from "@/lib/polaroid/sheet";
import { CARD_HEIGHT_MM, CARD_WIDTH_MM } from "@/lib/polaroid/types";
import { STRIP_HEIGHT_MM, STRIP_WIDTH_MM } from "./strip";
import type { Visit } from "./types";

export const PAPERS = {
  "4x6": { label: "4 x 6 photo, 2 minis", widthMm: 101.6, heightMm: 152.4 },
  a4: { label: "A4 sheet, 10 minis", widthMm: A4_WIDTH_MM, heightMm: A4_HEIGHT_MM },
  postcard: { label: "Postcard, 2 minis", widthMm: 100, heightMm: 148 },
  card: { label: "Card size, 1 mini", widthMm: CARD_WIDTH_MM, heightMm: CARD_HEIGHT_MM },
} as const;

export type Paper = keyof typeof PAPERS;

/** What a turn prints as. */
export type Format = "polaroid" | "strip";
export const formatOf = (v: Pick<Visit, "strip">): Format => (v.strip ? "strip" : "polaroid");

/** The papers each format fits on, with what a sheet of it holds. */
export const PAPER_LABELS: Record<Format, Partial<Record<Paper, string>>> = {
  polaroid: { "4x6": PAPERS["4x6"].label, a4: PAPERS.a4.label, postcard: PAPERS.postcard.label, card: PAPERS.card.label },
  strip: { "4x6": "4 x 6 photo, 2 strips", a4: "A4 sheet, 5 strips" },
};

/** The picked paper, or 4 x 6 where a strip doesn't fit on it. */
export const paperFor = (format: Format, picked: Paper): Paper => (PAPER_LABELS[format][picked] ? picked : DEFAULT_PAPER);

/** A whole turn on one sheet, in about a minute on a home inkjet. */
export const DEFAULT_PAPER: Paper = "4x6";

export const toPaper = (stored: string | null): Paper => (stored && stored in PAPERS ? (stored as Paper) : DEFAULT_PAPER);

export const PRINT_DPI = 300;
export const mmToPx = (mm: number) => Math.round((mm / 25.4) * PRINT_DPI);

/**
 * Whose cards go on the next sheet. The guest on screen always comes first, so
 * a reprint is never someone else's; an A4 sheet fills up with those waiting.
 */
export function sheetFor<T extends { id: string }>(plan: PrintPlan, waiting: readonly T[], open?: T): T[] {
  if (plan.paper !== "a4") return open ? [open] : waiting.slice(0, 1);
  const others = waiting.filter((v) => v.id !== open?.id);
  return [...(open ? [open] : []), ...others].slice(0, plan.slots.length);
}

/**
 * What goes in each slot. An A4 sheet has one card per guest; any smaller paper
 * is one guest's copies.
 */
export function slotCards<T>(plan: PrintPlan, cards: readonly T[]): T[] {
  if (!cards.length) return [];
  if (plan.paper === "a4") return cards.slice(0, plan.slots.length);
  return plan.slots.map(() => cards[0]);
}

export type PrintPlan = {
  paper: Paper;
  format: Format;
  widthMm: number;
  heightMm: number;
  slots: SheetSlot[];
  cutsX: number[];
  cutsY: number[];
};

export function printPlan(paper: Paper, format: Format = "polaroid"): PrintPlan {
  const { widthMm, heightMm } = PAPERS[paper];
  if (paper === "card") {
    const slot = { x: 0, y: 0, w: widthMm, h: heightMm, rotated: false };
    return { paper, format, widthMm, heightMm, slots: [slot], cutsX: [], cutsY: [] };
  }
  const strip = format === "strip";
  const { slots, cutsX, cutsY } = computeSheetLayout({
    pageWidth: widthMm,
    pageHeight: heightMm,
    // Two strips meet on a 4 x 6, so one cut down the middle parts them.
    gapMm: paper === "a4" ? 3 : strip ? 0 : 4,
    minMarginMm: 3,
    ...(strip ? { cardWidth: STRIP_WIDTH_MM, cardHeight: STRIP_HEIGHT_MM } : {}),
  });
  return { paper, format, widthMm, heightMm, slots, cutsX, cutsY };
}
