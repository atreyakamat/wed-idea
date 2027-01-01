import { describe, expect, it } from "vitest";
import { TEMPLATES } from "@/lib/polaroid/templates";
import { contrast, DEFAULT_SETUP, defaultTheme, parseSetup, photoAspect, STRIP_HEIGHT_MM, STRIP_THEMES, STRIP_WIDTH_MM, stripLayout, stripPalette, type StripTheme } from "./strip";

const themes = Object.keys(STRIP_THEMES) as StripTheme[];

describe("stripLayout", () => {
  it.each(themes.flatMap((t) => [[t, 3] as const, [t, 4] as const]))("%s with %i photos stays on the strip, in order, with nothing overlapping", (theme, shots) => {
    const { header, photos, footer } = stripLayout(shots, theme);
    expect(photos).toHaveLength(shots);
    const stack = [header, ...photos, footer];
    for (const [i, b] of stack.entries()) {
      expect(b.x).toBeGreaterThan(0);
      expect(b.x + b.w).toBeLessThan(STRIP_WIDTH_MM);
      if (i) expect(b.y).toBeGreaterThanOrEqual(stack[i - 1].y + stack[i - 1].h - 1e-9);
    }
    expect(footer.h).toBeGreaterThan(10);
    expect(footer.y + footer.h).toBeLessThan(STRIP_HEIGHT_MM);
    for (const p of photos) expect(p.w / p.h).toBeCloseTo(photoAspect(shots));
  });
});

describe("stripPalette", () => {
  it("keeps words readable and drawings visible on every card design", () => {
    for (const { defaultPalette } of TEMPLATES) {
      for (const theme of themes) {
        const p = stripPalette(theme, defaultPalette);
        expect(contrast(p.ink, p.paper)).toBeGreaterThan(4.5);
        expect(contrast(p.primary, p.paper)).toBeGreaterThanOrEqual(1.5);
        expect(contrast(p.accent, p.paper)).toBeGreaterThanOrEqual(1.5);
      }
    }
  });

  it("follows the event's own colours for plain and wedding strips", () => {
    const event = { paper: "#ffffff", primary: "#123456", accent: "#654321", ink: "#000000" };
    expect(stripPalette("wedding", event)).toEqual(event);
    expect(stripPalette("goa", event)).not.toEqual(event);
  });
});

describe("parseSetup", () => {
  it("starts with polaroids and no payment recorded", () => {
    expect(parseSetup(null)).toEqual(DEFAULT_SETUP);
    expect([DEFAULT_SETUP.format, DEFAULT_SETUP.payment]).toEqual(["polaroid", "none"]);
  });

  it("keeps good choices and drops bad ones", () => {
    expect(parseSetup('{"format":"strip","theme":"disco","shots":9,"countdown":5,"payment":"upi"}')).toEqual({ ...DEFAULT_SETUP, format: "strip", countdown: 5, payment: "upi" });
    for (const bad of ["not json", "null", "[]", "7"]) expect(parseSetup(bad)).toEqual(DEFAULT_SETUP);
  });

  it("matches the design to the kind of event", () => {
    expect((["wedding", "birthday", "popup", "other"] as const).map(defaultTheme)).toEqual(["wedding", "birthday", "goa", "plain"]);
  });
});
