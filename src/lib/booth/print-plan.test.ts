import { describe, expect, it } from "vitest";
import { mmToPx, paperFor, printPlan, sheetFor, slotCards, toPaper } from "./print-plan";

describe("printPlan", () => {
  it("fits two full-size minis on a postcard, inside the paper and apart", () => {
    const { slots, widthMm, heightMm } = printPlan("postcard");
    expect(slots).toHaveLength(2);
    for (const s of slots) {
      expect([s.w, s.h, s.rotated]).toEqual([86, 54, true]);
      expect(s.x).toBeGreaterThanOrEqual(3);
      expect(s.y).toBeGreaterThanOrEqual(3);
      expect(s.x + s.w).toBeLessThanOrEqual(widthMm - 3);
      expect(s.y + s.h).toBeLessThanOrEqual(heightMm - 3);
    }
    expect(slots[1].y).toBeGreaterThanOrEqual(slots[0].y + slots[0].h + 4);
  });

  it("fills a card sheet with one mini and no cut marks", () => {
    expect(printPlan("card")).toMatchObject({ slots: [{ x: 0, y: 0, w: 54, h: 86 }], cutsX: [], cutsY: [] });
  });

  it("fits ten minis on A4, one per waiting guest", () => {
    const plan = printPlan("a4");
    expect(plan.slots).toHaveLength(10);
    expect(slotCards(plan, ["a", "b", "c"])).toEqual(["a", "b", "c"]);
    expect(slotCards(printPlan("postcard"), ["a", "b"])).toEqual(["a", "a"]);
  });

  it("fits two full-size minis on a true 4 x 6 photo", () => {
    const { slots, widthMm, heightMm, cutsX, cutsY } = printPlan("4x6");
    expect([mmToPx(widthMm), mmToPx(heightMm)]).toEqual([1200, 1800]);
    expect(slots.map((s) => [s.w, s.h])).toEqual([[86, 54], [86, 54]]);
    for (const s of slots) {
      // The L3252 leaves a 3 mm border.
      expect(s.x).toBeGreaterThanOrEqual(3);
      expect(s.y).toBeGreaterThanOrEqual(3);
      expect(s.x + s.w).toBeLessThanOrEqual(widthMm - 3);
      expect(s.y + s.h).toBeLessThanOrEqual(heightMm - 3);
    }
    expect([cutsX.length, cutsY.length]).toEqual([2, 4]);
  });

  it("puts two strips on a 4 x 6, meeting in the middle, inside the printer's border", () => {
    const { slots, widthMm, heightMm } = printPlan("4x6", "strip");
    expect(slots).toHaveLength(2);
    expect(slots[0].x).toBeCloseTo(3);
    expect(slots[0].x + slots[0].w).toBeCloseTo(widthMm / 2);
    expect(slots[1].x).toBeCloseTo(widthMm / 2);
    expect(slots[1].x + slots[1].w).toBeCloseTo(widthMm - 3);
    expect([slots[0].y, slots[0].y + slots[0].h]).toEqual([expect.closeTo(3), expect.closeTo(heightMm - 3)]);
    expect(slotCards(printPlan("4x6", "strip"), ["a"])).toEqual(["a", "a"]);
  });

  it("puts one strip each from five guests on A4", () => {
    const plan = printPlan("a4", "strip");
    expect(plan.slots).toHaveLength(5);
    expect(slotCards(plan, ["a", "b"])).toEqual(["a", "b"]);
  });

  it("moves strips to 4 x 6 when the picked paper is too small for them", () => {
    expect([paperFor("strip", "postcard"), paperFor("strip", "card"), paperFor("strip", "a4"), paperFor("polaroid", "postcard")]).toEqual(["4x6", "4x6", "a4", "postcard"]);
  });

  it("uses 4 x 6 until another paper is picked", () => {
    expect([toPaper(null), toPaper("gone"), toPaper("a4")]).toEqual(["4x6", "4x6", "a4"]);
  });

  it("works at 300 dpi", () => {
    expect([mmToPx(100), mmToPx(148)]).toEqual([1181, 1748]);
  });
});

describe("sheetFor", () => {
  const guest = (id: string) => ({ id });
  const waiting = Array.from({ length: 12 }, (_, i) => guest(`w${i}`));
  const ids = (sheet: { id: string }[]) => sheet.map((v) => v.id);

  it("always reprints the guest on screen, even with others waiting", () => {
    const again = guest("again");
    expect(ids(sheetFor(printPlan("a4"), waiting.slice(0, 2), again))).toEqual(["again", "w0", "w1"]);
    expect(ids(sheetFor(printPlan("4x6"), waiting, again))).toEqual(["again"]);
  });

  it("includes a waiting guest on screen once, even when the sheet is full", () => {
    const sheet = ids(sheetFor(printPlan("a4"), waiting, waiting[11]));
    expect(sheet).toHaveLength(10);
    expect(sheet[0]).toBe("w11");
    expect(new Set(sheet).size).toBe(10);
  });

  it("takes the longest waiting first when nobody is on screen", () => {
    expect(ids(sheetFor(printPlan("a4"), waiting)).slice(0, 2)).toEqual(["w0", "w1"]);
    expect(ids(sheetFor(printPlan("4x6"), waiting))).toEqual(["w0"]);
    expect(sheetFor(printPlan("a4"), [])).toEqual([]);
  });
});
