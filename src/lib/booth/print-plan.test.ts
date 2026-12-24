import { describe, expect, it } from "vitest";
import { mmToPx, printPlan, slotCards } from "./print-plan";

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

  it("works at 300 dpi", () => {
    expect([mmToPx(100), mmToPx(148)]).toEqual([1181, 1748]);
  });
});
