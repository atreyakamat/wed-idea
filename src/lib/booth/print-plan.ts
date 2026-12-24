// Where mini polaroids go on paper. Any printer the phone can print to works;
// these are the sizes a small photo printer (postcard, card) and an A4 inkjet take.
import { A4_HEIGHT_MM, A4_WIDTH_MM, computeSheetLayout, type SheetSlot } from "@/lib/polaroid/sheet";
import { CARD_HEIGHT_MM, CARD_WIDTH_MM } from "@/lib/polaroid/types";

export const PAPERS = {
  a4: { label: "A4 sheet, 10 minis", widthMm: A4_WIDTH_MM, heightMm: A4_HEIGHT_MM },
  postcard: { label: "Postcard, 2 minis", widthMm: 100, heightMm: 148 },
  card: { label: "Card size, 1 mini", widthMm: CARD_WIDTH_MM, heightMm: CARD_HEIGHT_MM },
} as const;

export type Paper = keyof typeof PAPERS;

export const PRINT_DPI = 300;
export const mmToPx = (mm: number) => Math.round((mm / 25.4) * PRINT_DPI);

/**
 * What goes in each slot. A postcard or card sheet is one guest's copies; an A4
 * sheet takes one card from each guest still waiting for a print.
 */
export function slotCards<T>(plan: PrintPlan, cards: readonly T[]): T[] {
  if (!cards.length) return [];
  if (plan.paper === "a4") return cards.slice(0, plan.slots.length);
  return plan.slots.map(() => cards[0]);
}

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
  const { slots, cutsX, cutsY } = computeSheetLayout({ pageWidth: widthMm, pageHeight: heightMm, gapMm: paper === "a4" ? 3 : 4, minMarginMm: 3 });
  return { paper, widthMm, heightMm, slots, cutsX, cutsY };
}
