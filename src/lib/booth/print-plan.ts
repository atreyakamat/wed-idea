// Where mini polaroids go on the paper a small photo printer takes (Canon
// SELPHY CP1500: postcard 100 × 148 mm, or card 54 × 86 mm).
import { computeSheetLayout, type SheetSlot } from "@/lib/polaroid/sheet";
import { CARD_HEIGHT_MM, CARD_WIDTH_MM } from "@/lib/polaroid/types";

export const PAPERS = {
  postcard: { label: "Postcard, 2 minis", widthMm: 100, heightMm: 148 },
  card: { label: "Card size, 1 mini", widthMm: CARD_WIDTH_MM, heightMm: CARD_HEIGHT_MM },
} as const;

export type Paper = keyof typeof PAPERS;

export const PRINT_DPI = 300;
export const mmToPx = (mm: number) => Math.round((mm / 25.4) * PRINT_DPI);

export type PrintPlan = {
  paper: Paper;
  widthMm: number;
  heightMm: number;
  slots: SheetSlot[];
  cutsX: number[];
  cutsY: number[];
};

export function printPlan(paper: Paper): PrintPlan {
  const { widthMm, heightMm } = PAPERS[paper];
  if (paper === "card") {
    const slot = { x: 0, y: 0, w: widthMm, h: heightMm, rotated: false };
    return { paper, widthMm, heightMm, slots: [slot], cutsX: [], cutsY: [] };
  }
  const { slots, cutsX, cutsY } = computeSheetLayout({ pageWidth: widthMm, pageHeight: heightMm, gapMm: 4, minMarginMm: 3 });
  return { paper, widthMm, heightMm, slots, cutsX, cutsY };
}
