// Photo booth strips: sizes, themes and colours. Everything is in millimetres
// on the printed strip, like the polaroid templates, so the preview and the
// print come from the same numbers.
import type { EventType } from "./wording";
import type { Palette } from "@/lib/polaroid/types";

/** Two of these fill a 4 x 6 photo inside the 3 mm border a home inkjet leaves. */
export const STRIP_WIDTH_MM = 47.8;
export const STRIP_HEIGHT_MM = 146.4;
const MARGIN_MM = 3.5;

export const STRIP_THEMES = {
  plain: "Plain",
  wedding: "Wedding",
  birthday: "Birthday",
  goa: "Goa sunset",
  date: "Date night",
  cafe: "Café",
} as const;
export type StripTheme = keyof typeof STRIP_THEMES;

export type Shots = 3 | 4;

/** Null for a theme that wears the event's own colours. */
const OWN_COLOURS: Record<StripTheme, Palette | null> = {
  plain: null,
  wedding: null,
  birthday: { paper: "#fff8e7", primary: "#e2504a", accent: "#2f8f9d", ink: "#3a2a3f" },
  goa: { paper: "#fff3e0", primary: "#ee6c3a", accent: "#1f7a8c", ink: "#5a2a2a" },
  date: { paper: "#1f2440", primary: "#f4d27a", accent: "#ef8fa3", ink: "#f7f0e3" },
  cafe: { paper: "#f6efe4", primary: "#6b4028", accent: "#b9763f", ink: "#3b251a" },
};

const channel = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const luminance = (hex: string) =>
  [0.2126, 0.7152, 0.0722].reduce((sum, weight, i) => sum + weight * channel(parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255), 0);

/** WCAG contrast, 1 (the same) to 21 (black on white). */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** The strip's colours. Some card designs use one colour for paper and frame, so drawings must not vanish on it. */
export function stripPalette(theme: StripTheme, event: Palette): Palette {
  const own = OWN_COLOURS[theme];
  if (own) return own;
  const seen = (colour: string) => (contrast(colour, event.paper) >= 1.5 ? colour : event.ink);
  return { ...event, primary: seen(event.primary), accent: seen(event.accent) };
}

export const defaultTheme = (type: EventType): StripTheme => ({ wedding: "wedding", birthday: "birthday", popup: "goa", other: "plain" } as const)[type];

export type Box = { x: number; y: number; w: number; h: number };

/** Where the drawing, photos and words go. */
export function stripLayout(shots: Shots, theme: StripTheme): { header: Box; photos: Box[]; footer: Box } {
  const x = MARGIN_MM;
  const w = STRIP_WIDTH_MM - 2 * MARGIN_MM;
  const photoH = w / photoAspect(shots);
  const gap = 2;
  const free = STRIP_HEIGHT_MM - 2 * MARGIN_MM - shots * photoH - (shots - 1) * gap;
  const headerH = theme === "plain" ? 0 : free * 0.4;
  const photos = Array.from({ length: shots }, (_, i) => ({ x, y: MARGIN_MM + headerH + i * (photoH + gap), w, h: photoH }));
  const footerY = photos[shots - 1].y + photoH;
  return { header: { x, y: MARGIN_MM, w, h: headerH }, photos, footer: { x, y: footerY, w, h: STRIP_HEIGHT_MM - MARGIN_MM - footerY } };
}

/** Width over height of each photo; the camera preview uses the same shape. */
export const photoAspect = (shots: Shots) => (shots === 4 ? 3 / 2 : 4 / 3);

/** How this phone takes strips, and how its booth mode behaves. */
export type StripSetup = {
  format: "polaroid" | "strip";
  /** Null follows the kind of event. */
  theme: StripTheme | null;
  shots: Shots;
  countdown: 3 | 5;
  facing: "user" | "environment";
  /** Booth mode: open the print box for each guest, or leave printing to staff. */
  printNow: boolean;
  /** Booth mode: what to log when a strip comes out. */
  payment: "none" | "cash" | "upi";
};

export const DEFAULT_SETUP: StripSetup = { format: "polaroid", theme: null, shots: 4, countdown: 3, facing: "user", printNow: true, payment: "none" };

/** Reads what the phone saved, dropping anything it doesn't know. */
export function parseSetup(stored: string | null): StripSetup {
  let saved: Partial<StripSetup>;
  try {
    saved = (JSON.parse(stored ?? "{}") ?? {}) as Partial<StripSetup>;
  } catch {
    return DEFAULT_SETUP;
  }
  const pick = <K extends keyof StripSetup>(key: K, allowed: readonly StripSetup[K][]) => (allowed.includes(saved[key] as StripSetup[K]) ? (saved[key] as StripSetup[K]) : DEFAULT_SETUP[key]);
  return {
    format: pick("format", ["polaroid", "strip"]),
    theme: pick("theme", [null, ...(Object.keys(STRIP_THEMES) as StripTheme[])]),
    shots: pick("shots", [3, 4]),
    countdown: pick("countdown", [3, 5]),
    facing: pick("facing", ["user", "environment"]),
    printNow: pick("printNow", [true, false]),
    payment: pick("payment", ["none", "cash", "upi"]),
  };
}
