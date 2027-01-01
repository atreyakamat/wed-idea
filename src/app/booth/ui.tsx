"use client";

/** Buttons used across the booth: yellow for the next thing to do. */
export const primaryButton = "rounded-full bg-[var(--booth-yellow)] font-semibold text-black disabled:opacity-40";
export const quietButton = "rounded-full bg-[var(--booth-chip)] font-semibold disabled:opacity-40";
export const panel = "w-full rounded-3xl bg-[var(--booth-chip)] p-4";

const STEPS = ["Photo", "Guest", "Print & pay"];

/** Where the operator is in one guest's turn. */
export function Steps({ current }: Readonly<{ current: number }>) {
  return (
    <ol className="flex justify-center gap-2 text-xs">
      {STEPS.map((label, i) => (
        <li
          key={label}
          aria-current={i === current ? "step" : undefined}
          className={`rounded-full px-3 py-1 ${i === current ? "bg-[var(--booth-yellow)] font-semibold text-black" : "text-white/60"}`}
        >
          {i < current ? "✓" : i + 1} {label}
        </li>
      ))}
    </ol>
  );
}

/** Polaroid or strip, and the way into booth mode. Sits above the camera. */
export function FormatSwitch({ strip, onPick, onSetup }: Readonly<{ strip: boolean; onPick: (strip: boolean) => void; onSetup: () => void }>) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2 text-sm">
      <div className="flex rounded-full bg-[var(--booth-chip)] p-1" role="group" aria-label="What to take">
        {[false, true].map((s) => (
          <button key={String(s)} type="button" aria-pressed={s === strip} onClick={() => onPick(s)} className={`rounded-full px-4 py-1.5 font-semibold ${s === strip ? "bg-white text-black" : "text-white/70"}`}>
            {s ? "Strip" : "Polaroid"}
          </button>
        ))}
      </div>
      <button type="button" onClick={onSetup} className={`${quietButton} px-4 py-2.5`}>
        Strips and booth mode
      </button>
    </div>
  );
}

/** A short buzz where the phone supports it. */
export function buzz(ms = 30) {
  navigator.vibrate?.(ms);
}

/** Asks whether a sheet came out. Until the answer is yes, its guests keep waiting. */
export function PrintedSheet({ guests, onPrinted, onFailed }: Readonly<{ guests: string[]; onPrinted: () => void; onFailed: () => void }>) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-label="Did it print?">
      <div className={`${panel} booth-in max-w-md pb-[calc(env(safe-area-inset-bottom)+16px)]`}>
        <p className="text-lg font-semibold">Did it print?</p>
        <p className="mt-1 text-sm text-white/70">{guests.join(", ")}</p>
        <div className="mt-4 flex flex-col gap-2">
          <button type="button" onClick={onPrinted} className={`${primaryButton} py-4 text-lg`}>
            Yes, it came out
          </button>
          <button type="button" onClick={onFailed} className="rounded-full border border-white/30 py-3 font-semibold">
            No, print later
          </button>
        </div>
      </div>
    </div>
  );
}

/** Asks before something that can't be undone, in the booth's own style. */
export function ConfirmSheet({
  title,
  body,
  action,
  onConfirm,
  onCancel,
}: Readonly<{ title: string; body: string; action: string; onConfirm: () => void; onCancel: () => void }>) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className={`${panel} booth-in max-w-md pb-[calc(env(safe-area-inset-bottom)+16px)]`}>
        <p className="text-lg font-semibold">{title}</p>
        <p className="mt-1 text-sm text-white/70">{body}</p>
        <div className="mt-4 flex flex-col gap-2">
          <button type="button" onClick={onConfirm} className="rounded-full bg-[var(--booth-red)] py-3 font-semibold text-black">
            {action}
          </button>
          <button type="button" onClick={onCancel} autoFocus className="rounded-full border border-white/30 py-3 font-semibold">
            Keep
          </button>
        </div>
      </div>
    </div>
  );
}
