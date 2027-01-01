import { STRIP_HEIGHT_MM, STRIP_WIDTH_MM, stripLayout, type Box, type Shots, type StripTheme } from "@/lib/booth/strip";
import { fitFontSize, MM_PER_PT } from "@/lib/polaroid/fit-text";
import { getFilter } from "@/lib/polaroid/filters";
import type { CardText, FontRole, Palette } from "@/lib/polaroid/types";
import { FilterPrimitive, FONT_FAMILY } from "./polaroid-card";

type Props = {
  theme: StripTheme;
  shots: Shots;
  palette: Palette;
  text: CardText;
  filterId?: string | null;
  /** Photo URLs, top to bottom. A soft placeholder is drawn for a missing one. */
  photoHrefs: readonly string[];
  /** Unique per strip on the page, for SVG ids. */
  uid: string;
  className?: string;
};

type Style = { font: FontRole; sizePt: number; color: string; italic?: boolean; spacingEm?: number };

/** One centred line of text that shrinks to fit. */
function Line({ value, cx, y, w, font, sizePt, color, italic, spacingEm }: Readonly<Style & { value?: string; cx: number; y: number; w: number }>) {
  if (!value) return null;
  const fit = fitFontSize(value, { font, sizePt, minSizePt: sizePt * 0.55, maxWidthMm: w, letterSpacingEm: spacingEm });
  const size = fit.sizePt * MM_PER_PT;
  return (
    <text
      x={cx}
      y={y}
      fill={color}
      textAnchor="middle"
      style={{ fontFamily: FONT_FAMILY[font], fontSize: size, fontStyle: italic ? "italic" : "normal", letterSpacing: spacingEm ? spacingEm * size : undefined }}
      {...(fit.overflows ? { textLength: w, lengthAdjust: "spacingAndGlyphs" } : {})}
    >
      {value}
    </text>
  );
}

const round = (n: number) => Math.round(n * 100) / 100;

function Heart({ x, y, s, color }: Readonly<{ x: number; y: number; s: number; color: string }>) {
  return <path transform={`translate(${round(x)} ${round(y)}) scale(${s})`} fill={color} d="M0 .35C-.05 .3-.5 .05-.5-.2-.5-.45-.2-.55 0-.3 .2-.55 .5-.45 .5-.2 .5 .05 .05 .3 0 .35Z" />;
}

function HeartRow({ cx, y, n, s, color }: Readonly<{ cx: number; y: number; n: number; s: number; color: string }>) {
  const middle = Math.floor(n / 2);
  return Array.from({ length: n }, (_, i) => <Heart key={i} x={cx + (i - middle) * s * 1.8} y={y} s={i === middle ? s * 1.25 : s} color={color} />);
}

function Star({ x, y, r, color }: Readonly<{ x: number; y: number; r: number; color: string }>) {
  const points = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const d = i % 2 ? r * 0.45 : r;
    return `${round(x + Math.cos(a) * d)},${round(y + Math.sin(a) * d)}`;
  });
  return <polygon points={points.join(" ")} fill={color} />;
}

/** A wavy line across `w`, `period` mm per wave. */
function Wave({ x, y, w, amp, period, color }: Readonly<{ x: number; y: number; w: number; amp: number; period: number; color: string }>) {
  const halves = Math.floor((w / period) * 2);
  const step = w / halves;
  const bends = Array.from({ length: halves }, (_, i) => `q${round(step / 2)} ${round((i % 2 ? 2 : -2) * amp)} ${round(step)} 0`);
  return <path d={`M${round(x)} ${round(y)}${bends.join("")}`} fill="none" stroke={color} strokeWidth={0.45} strokeLinecap="round" />;
}

/** Two linked rings with a stone. */
function Rings({ box, palette }: Readonly<{ box: Box; palette: Palette }>) {
  const r = Math.min(box.h * 0.32, box.w * 0.115);
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h * 0.56;
  const sx = cx - r * 0.55;
  return (
    <g>
      {[-1, 1].map((side) => (
        <circle key={side} cx={cx + side * r * 0.55} cy={cy} r={r} fill="none" stroke={palette.primary} strokeWidth={r * 0.2} />
      ))}
      <path d={`M${sx} ${cy - r * 1.55}l${r * 0.34} ${r * 0.35}l${-r * 0.34} ${r * 0.35}l${-r * 0.34} ${-r * 0.35}Z`} fill={palette.accent} />
      {[-1, 1].map((side) => (
        <HeartRow key={side} cx={cx + side * box.w * 0.32} y={cy} n={3} s={r * 0.36} color={palette.accent} />
      ))}
    </g>
  );
}

/** Party flags on a string, right across the strip, over a greeting where there's room. */
function Bunting({ box, palette }: Readonly<{ box: Box; palette: Palette }>) {
  const n = 9;
  const step = STRIP_WIDTH_MM / n;
  const sag = box.h * 0.22;
  const at = (t: number) => box.y * 0.5 + Math.sin(t * Math.PI) * sag;
  const colours = [palette.primary, palette.accent, "#f2b544"];
  return (
    <g>
      <path d={`M0 ${at(0)}Q${STRIP_WIDTH_MM / 2} ${at(0) + sag * 2} ${STRIP_WIDTH_MM} ${at(0)}`} fill="none" stroke={palette.ink} strokeWidth={0.3} />
      {Array.from({ length: n }, (_, i) => {
        const x = step * (i + 0.5);
        const y = at((i + 0.5) / n);
        return <path key={i} d={`M${round(x - step * 0.42)} ${round(y)}H${round(x + step * 0.42)}L${round(x)} ${round(y + Math.min(step * 1.1, box.h * 0.55))}Z`} fill={colours[i % colours.length]} />;
      })}
      {box.h > 14 ? <Line value="Happy birthday!" cx={STRIP_WIDTH_MM / 2} y={box.y + box.h * 0.84} w={box.w} font="hand" sizePt={17} color={palette.ink} /> : null}
    </g>
  );
}

/** Confetti in the same places on every print. */
function Confetti({ box, palette }: Readonly<{ box: Box; palette: Palette }>) {
  const colours = [palette.primary, palette.accent, "#f2b544"];
  return Array.from({ length: 26 }, (_, i) => {
    // Golden-ratio steps spread the dots evenly without looking like a grid.
    const x = box.x + ((i * 0.618) % 1) * box.w;
    const y = box.y + ((i * 0.755 + 0.2) % 1) * box.h;
    const s = 0.5 + ((i * 7) % 5) * 0.12;
    return i % 2 ? (
      <circle key={i} cx={round(x)} cy={round(y)} r={round(s / 2)} fill={colours[i % 3]} />
    ) : (
      <rect key={i} x={round(x)} y={round(y)} width={round(s * 1.5)} height={round(s * 0.7)} fill={colours[i % 3]} transform={`rotate(${(i * 47) % 90} ${round(x)} ${round(y)})`} />
    );
  });
}

/** A setting sun with rays, cut by stripes, over the sea. */
function Sunset({ box, palette }: Readonly<{ box: Box; palette: Palette }>) {
  const cx = box.x + box.w / 2;
  const horizon = box.y + box.h * 0.7;
  const r = box.h * 0.4;
  return (
    <g>
      {Array.from({ length: 9 }, (_, i) => {
        const a = Math.PI + (i * Math.PI) / 8;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        return <line key={i} x1={round(cx + c * r * 1.2)} y1={round(horizon + s * r * 1.2)} x2={round(cx + c * r * 1.65)} y2={round(horizon + s * r * 1.65)} stroke="#f2b544" strokeWidth={0.5} strokeLinecap="round" />;
      })}
      <path d={`M${cx - r} ${horizon}A${r} ${r} 0 0 1 ${cx + r} ${horizon}Z`} fill={palette.primary} />
      {[1, 2, 3].map((i) => (
        <rect key={i} x={cx - r} y={horizon - (i * r) / 4.2} width={r * 2} height={r * 0.07} fill={palette.paper} />
      ))}
      <rect x={box.x} y={horizon} width={box.w} height={0.35} fill={palette.accent} />
      <Wave x={box.x} y={horizon + box.h * 0.12} w={box.w} amp={0.45} period={5} color={palette.accent} />
      <Wave x={box.x + 3} y={horizon + box.h * 0.22} w={box.w - 6} amp={0.4} period={4} color={palette.accent} />
    </g>
  );
}

/** A crescent moon among stars. */
function Moon({ box, palette }: Readonly<{ box: Box; palette: Palette }>) {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const r = box.h * 0.36;
  const stars = [
    [-0.4, -0.2, 0.9],
    [-0.28, 0.25, 0.6],
    [-0.17, -0.3, 0.5],
    [0.18, 0.28, 0.6],
    [0.3, -0.25, 0.9],
    [0.42, 0.15, 0.55],
  ];
  return (
    <g>
      <path d={`M${cx + r * 0.35} ${cy - r * 0.94}A${r} ${r} 0 1 0 ${cx + r * 0.94} ${cy + r * 0.35}A${r * 0.82} ${r * 0.82} 0 0 1 ${cx + r * 0.35} ${cy - r * 0.94}Z`} fill={palette.primary} />
      {stars.map(([dx, dy, s]) => (
        <Star key={dx} x={cx + dx * box.w} y={cy + dy * box.h} r={s * box.h * 0.1} color={palette.primary} />
      ))}
    </g>
  );
}

/** A cup of coffee with steam. */
function Cup({ box, palette }: Readonly<{ box: Box; palette: Palette }>) {
  const cx = box.x + box.w / 2;
  const w = box.h * 0.62;
  const h = box.h * 0.42;
  const top = box.y + box.h * 0.42;
  const puff = box.h * 0.3;
  return (
    <g>
      {[-0.25, 0, 0.25].map((d) => (
        <path key={d} d={`M${cx + d * w} ${top - 0.5}c${-puff * 0.3} ${-puff * 0.4} ${puff * 0.3} ${-puff * 0.6} 0 ${-puff}`} fill="none" stroke={palette.accent} strokeWidth={0.45} strokeLinecap="round" />
      ))}
      <path d={`M${cx - w / 2} ${top}H${cx + w / 2}L${cx + w * 0.38} ${top + h}H${cx - w * 0.38}Z`} fill={palette.primary} />
      <circle cx={cx + w * 0.49} cy={top + h * 0.38} r={h * 0.24} fill="none" stroke={palette.primary} strokeWidth={h * 0.11} />
      <rect x={cx - w * 0.75} y={top + h + box.h * 0.03} width={w * 1.5} height={box.h * 0.05} rx={0.3} fill={palette.primary} />
    </g>
  );
}

const HEADERS: Record<StripTheme, ((p: Readonly<{ box: Box; palette: Palette }>) => React.ReactNode) | null> = {
  plain: null,
  wedding: Rings,
  birthday: Bunting,
  goa: Sunset,
  date: Moon,
  cafe: Cup,
};

/** A till receipt's lines: what was had, and what it came to. */
function CafeBill({ box, palette, text, k }: Readonly<{ box: Box; palette: Palette; text: CardText; k: number }>) {
  const rows = [
    [text.names, "1"],
    ["Good company", "1"],
    ["Total", "priceless"],
  ];
  const size = 6.6 * k * MM_PER_PT;
  const at = (i: number) => box.y + box.h * (0.3 + i * 0.235);
  const line = (y: number) => <line x1={box.x} x2={box.x + box.w} y1={y} y2={y} stroke={palette.accent} strokeWidth={0.25} strokeDasharray="1 0.8" />;
  return (
    <g style={{ fontFamily: FONT_FAMILY.mono, fontSize: size }} fill={palette.ink}>
      {line(box.y + box.h * 0.13)}
      {rows.map(([what, count], i) => {
        // A long name is squeezed to leave room for the count.
        const room = box.w - (count.length + 1.5) * size * 0.62;
        const wide = what.length * size * 0.62 > room;
        return (
          <g key={what} fontWeight={i === 2 ? 700 : undefined}>
            <text x={box.x} y={at(i)} {...(wide ? { textLength: room, lengthAdjust: "spacingAndGlyphs" } : {})}>
              {what}
            </text>
            <text x={box.x + box.w} y={at(i)} textAnchor="end">
              {count}
            </text>
          </g>
        );
      })}
      <text x={box.x + box.w / 2} y={box.y + box.h * 0.97} textAnchor="middle" style={{ fontSize: size * 0.85 }}>
        {text.date}
      </text>
    </g>
  );
}

function Footer({ theme, box, palette, text, roomy }: Readonly<{ theme: StripTheme; box: Box; palette: Palette; text: CardText; roomy: boolean }>) {
  const cx = box.x + box.w / 2;
  /** Bigger words where three photos leave more room. */
  const k = roomy ? 1.3 : 0.85;
  const row = (share: number) => box.y + box.h * share;
  const line = (value: string | undefined, share: number, style: Style) => <Line value={value} cx={cx} y={row(share)} w={box.w} {...style} sizePt={style.sizePt * k} />;
  const { ink, primary, accent } = palette;
  switch (theme) {
    case "wedding":
      return (
        <g>
          {line(text.names, 0.5, { font: "script", sizePt: 17, color: primary })}
          {line(text.date, 0.8, { font: "serif", sizePt: 6.5, color: ink, spacingEm: 0.2 })}
          <HeartRow cx={cx} y={row(0.94)} n={5} s={1.2 * k} color={accent} />
        </g>
      );
    case "birthday":
      return (
        <g>
          <Confetti box={{ ...box, y: row(0.07), h: box.h * 0.17 }} palette={palette} />
          {line(text.names, 0.55, { font: "hand", sizePt: 17, color: primary })}
          {line("make a wish", 0.77, { font: "sans", sizePt: 5.5, color: ink, spacingEm: 0.25 })}
          {line(text.date, 0.97, { font: "sans", sizePt: 5.5, color: accent })}
        </g>
      );
    case "goa":
      return (
        <g>
          <Wave x={box.x} y={row(0.16)} w={box.w} amp={0.5} period={5} color={accent} />
          {line(text.names, 0.53, { font: "display", sizePt: 16, color: primary })}
          {line(text.place, 0.77, { font: "sans", sizePt: 6, color: ink, spacingEm: 0.12 })}
          {line(text.date, 0.96, { font: "sans", sizePt: 5.5, color: accent })}
        </g>
      );
    case "date":
      return (
        <g>
          {line(text.names, 0.46, { font: "hand", sizePt: 17, color: ink })}
          <HeartRow cx={cx} y={row(0.68)} n={3} s={1.5 * k} color={accent} />
          {line(text.date, 0.94, { font: "hand", sizePt: 9, color: primary })}
        </g>
      );
    case "cafe":
      return <CafeBill box={box} palette={palette} text={text} k={k} />;
    default:
      return (
        <g>
          {line(text.names, 0.48, { font: "display", sizePt: 20, color: primary })}
          {line(text.date, 0.7, { font: "sans", sizePt: 6.5, color: ink, spacingEm: 0.15 })}
          {line(text.place, 0.86, { font: "sans", sizePt: 6, color: ink })}
        </g>
      );
  }
}

/**
 * One photo strip as SVG in millimetre units. Like PolaroidCard, the same
 * component draws the preview and the print.
 */
export function StripCard({ theme, shots, palette, text, filterId, photoHrefs, uid, className }: Readonly<Props>) {
  const { header, photos, footer } = stripLayout(shots, theme);
  const filter = getFilter(filterId);
  const filterSvgId = `${uid}-filter`;
  const Header = HEADERS[theme];
  return (
    <svg viewBox={`0 0 ${STRIP_WIDTH_MM} ${STRIP_HEIGHT_MM}`} className={className} role="img" aria-label={`Photo strip for ${text.names}`} xmlns="http://www.w3.org/2000/svg">
      <defs>
        {photos.map((p, i) => (
          <clipPath key={i} id={`${uid}-photo-${i}`}>
            <rect x={p.x} y={p.y} width={p.w} height={p.h} />
          </clipPath>
        ))}
        {filter.steps.length ? (
          <filter id={filterSvgId} colorInterpolationFilters="sRGB">
            {filter.steps.map((step, i) => (
              <FilterPrimitive key={i} step={step} />
            ))}
          </filter>
        ) : null}
      </defs>
      <rect width={STRIP_WIDTH_MM} height={STRIP_HEIGHT_MM} fill={palette.paper} />
      {Header ? <Header box={header} palette={palette} /> : null}
      {photos.map((p, i) => (
        <g key={i}>
          <rect x={p.x} y={p.y} width={p.w} height={p.h} fill="#e9e3da" />
          {photoHrefs[i] ? (
            <image
              href={photoHrefs[i]}
              x={p.x}
              y={p.y}
              width={p.w}
              height={p.h}
              preserveAspectRatio="xMidYMid slice"
              clipPath={`url(#${uid}-photo-${i})`}
              filter={filter.steps.length ? `url(#${filterSvgId})` : undefined}
            />
          ) : null}
        </g>
      ))}
      <Footer theme={theme} box={footer} palette={palette} text={text} roomy={shots === 3} />
    </svg>
  );
}
