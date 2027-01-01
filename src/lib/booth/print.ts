// Browser-only: draws the print as one image, then prints or shares it.
import { saveBlob } from "@/lib/gallery/export-polaroid";
import { nativePrint, toBase64 } from "./native";
import { mmToPx, slotCards, type PrintPlan } from "./print-plan";

const MARK_GAP_MM = 1;

async function loadImage(blob: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function drawCutMarks(ctx: CanvasRenderingContext2D, plan: PrintPlan) {
  if (!plan.cutsX.length) return;
  const top = Math.min(...plan.slots.map((s) => s.y));
  const bottom = Math.max(...plan.slots.map((s) => s.y + s.h));
  const left = Math.min(...plan.slots.map((s) => s.x));
  const right = Math.max(...plan.slots.map((s) => s.x + s.w));
  ctx.strokeStyle = "#777777";
  ctx.lineWidth = 2;
  ctx.beginPath();
  const line = (x1: number, y1: number, x2: number, y2: number) => {
    ctx.moveTo(mmToPx(x1), mmToPx(y1));
    ctx.lineTo(mmToPx(x2), mmToPx(y2));
  };
  for (const x of plan.cutsX) {
    line(x, 0, x, top - MARK_GAP_MM);
    line(x, bottom + MARK_GAP_MM, x, plan.heightMm);
  }
  for (const y of plan.cutsY) {
    line(0, y, left - MARK_GAP_MM, y);
    line(right + MARK_GAP_MM, y, plan.widthMm, y);
  }
  ctx.stroke();
}

/** Two strips share a 4 x 6 with no gap, so the cut is drawn between them. */
function drawMiddleCut(ctx: CanvasRenderingContext2D, plan: PrintPlan) {
  const x = mmToPx(plan.widthMm / 2);
  ctx.save();
  ctx.strokeStyle = "#999999";
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 10]);
  ctx.beginPath();
  ctx.moveTo(x, 0);
  ctx.lineTo(x, mmToPx(plan.heightMm));
  ctx.stroke();
  ctx.restore();
}

/** One JPEG the size of the paper, filled as slotCards() says. */
export async function composePrint(cards: Blob[], plan: PrintPlan): Promise<Blob> {
  const images = await Promise.all(cards.map(loadImage));
  const canvas = document.createElement("canvas");
  canvas.width = mmToPx(plan.widthMm);
  canvas.height = mmToPx(plan.heightMm);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Couldn't prepare the print.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = "high";
  for (const [i, img] of slotCards(plan, images).entries()) {
    const s = plan.slots[i];
    ctx.save();
    ctx.translate(mmToPx(s.x), mmToPx(s.y));
    if (s.rotated) {
      ctx.translate(mmToPx(s.w), 0);
      ctx.rotate(Math.PI / 2);
      ctx.drawImage(img, 0, 0, mmToPx(s.h), mmToPx(s.w));
    } else {
      ctx.drawImage(img, 0, 0, mmToPx(s.w), mmToPx(s.h));
    }
    ctx.restore();
  }
  drawCutMarks(ctx, plan);
  if (plan.format === "strip" && plan.paper === "4x6") drawMiddleCut(ctx, plan);
  const out = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.95));
  if (!out) throw new Error("Couldn't prepare the print.");
  return out;
}

const PRINT_ID = "booth-print";

/** Opens the phone's print dialog with only the print image, at paper size. */
export async function printImage(image: Blob, plan: PrintPlan): Promise<void> {
  const native = nativePrint();
  if (native) return native.print({ data: await toBase64(image), widthMm: plan.widthMm, heightMm: plan.heightMm });
  document.getElementById(PRINT_ID)?.remove();
  const url = URL.createObjectURL(image);
  const holder = document.createElement("div");
  holder.id = PRINT_ID;
  const style = document.createElement("style");
  const { widthMm: w, heightMm: h } = plan;
  style.textContent = `
    #${PRINT_ID} { display: none; }
    @media print {
      @page { size: ${w}mm ${h}mm; margin: 0; }
      html, body { margin: 0 !important; padding: 0 !important; background: #fff !important; min-height: 0 !important; }
      body > :not(#${PRINT_ID}) { display: none !important; }
      #${PRINT_ID} { display: block; }
      #${PRINT_ID} img { display: block; width: ${w}mm; height: ${h}mm; }
    }`;
  const img = document.createElement("img");
  img.alt = "Polaroid print";
  img.src = url;
  holder.append(style, img);
  document.body.appendChild(holder);
  await img.decode();
  // Some phones return from print() before the preview is drawn, so the image
  // stays in the page until the next print replaces it.
  window.print();
  setTimeout(() => URL.revokeObjectURL(url), 5 * 60_000);
}

/** Hands the image to the printer maker's app; saves it where sharing isn't offered. */
export async function sharePrint(image: Blob, filename: string): Promise<"shared" | "saved" | "cancelled"> {
  const native = nativePrint();
  if (native) {
    await native.share({ data: await toBase64(image), filename });
    return "shared";
  }
  const file = new File([image], filename, { type: "image/jpeg" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return "shared";
    } catch (e) {
      if ((e as Error).name === "AbortError") return "cancelled";
    }
  }
  saveBlob(image, filename);
  return "saved";
}
