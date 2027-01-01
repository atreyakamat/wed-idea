"use client";

import { StripCard } from "@/components/polaroid/strip-card";
import { defaultTheme, STRIP_THEMES, stripPalette, type StripSetup, type StripTheme } from "@/lib/booth/strip";
import { PAPER_LABELS, type Paper } from "@/lib/booth/print-plan";
import type { BoothEvent } from "@/lib/booth/types";
import { formatInr } from "@/lib/domain/money";
import { resolveTheme } from "@/lib/polaroid/theme";
import { primaryButton, quietButton } from "./ui";

function Choice<T extends string | number | boolean>({
  label,
  value,
  options,
  onPick,
}: Readonly<{ label: string; value: T; options: readonly (readonly [T, string])[]; onPick: (v: T) => void }>) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm text-white/70">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([id, text]) => (
          <button
            key={String(id)}
            type="button"
            aria-pressed={id === value}
            onClick={() => onPick(id)}
            className={`rounded-full px-4 py-2.5 text-sm font-semibold ${id === value ? "bg-[var(--booth-yellow)] text-black" : "bg-[var(--booth-chip)]"}`}
          >
            {text}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

type Props = {
  event: BoothEvent;
  setup: StripSetup;
  paper: Paper;
  onChange: (patch: Partial<StripSetup>) => void;
  onPaper: (paper: Paper) => void;
  onStart: () => void;
  onBack: () => void;
};

/** Staff choose the strip, then hand the phone over to guests. */
export function SetupScreen({ event, setup, paper, onChange, onPaper, onStart, onBack }: Readonly<Props>) {
  const theme = setup.theme ?? defaultTheme(event.type);
  const { palette, text, filterId } = resolveTheme(event.theme);
  const price = event.printPricePaise;
  return (
    <div className="booth-in mx-auto flex w-full max-w-md flex-col gap-5">
      <div className="flex justify-center">
        <StripCard uid="setup" theme={theme} shots={setup.shots} palette={stripPalette(theme, palette)} text={text} filterId={filterId} photoHrefs={[]} className="h-72 w-auto shadow-2xl" />
      </div>
      <Choice label="Design" value={theme} options={Object.entries(STRIP_THEMES) as [StripTheme, string][]} onPick={(v) => onChange({ theme: v })} />
      <Choice label="Photos on each strip" value={setup.shots} options={[[4, "4 photos"], [3, "3 photos"]]} onPick={(v) => onChange({ shots: v })} />
      <Choice label="Countdown before each photo" value={setup.countdown} options={[[3, "3 seconds"], [5, "5 seconds"]]} onPick={(v) => onChange({ countdown: v })} />
      <Choice label="Paper" value={paper} options={Object.entries(PAPER_LABELS.strip) as [Paper, string][]} onPick={onPaper} />

      <section className="flex flex-col gap-5 rounded-3xl border border-white/15 p-4">
        <div>
          <h2 className="text-lg font-semibold">Booth mode</h2>
          <p className="mt-1 text-sm text-white/70">Guests use the phone themselves with one Start button. To leave, press and hold Staff in the corner.</p>
        </div>
        <Choice label="Camera" value={setup.facing} options={[["user", "Front"], ["environment", "Back"]]} onPick={(v) => onChange({ facing: v })} />
        {paper === "a4" ? (
          <p className="text-sm text-white/70">On A4, strips wait in Today until you print a sheet of 5.</p>
        ) : (
          <Choice label="After the photos" value={setup.printNow} options={[[true, "Guest prints"], [false, "Staff print from Today"]]} onPick={(v) => onChange({ printNow: v })} />
        )}
        {price && setup.printNow && paper !== "a4" ? (
          <Choice
            label={`When a strip comes out, record ${formatInr(price)} as`}
            value={setup.payment}
            options={[["none", "Nothing"], ["cash", "Cash"], ["upi", "UPI"]]}
            onPick={(v) => onChange({ payment: v })}
          />
        ) : null}
        <button type="button" onClick={onStart} className={`${primaryButton} py-4 text-lg`}>
          Start booth mode
        </button>
      </section>
      <button type="button" onClick={onBack} className={`${quietButton} py-3`}>
        Back to camera
      </button>
    </div>
  );
}
