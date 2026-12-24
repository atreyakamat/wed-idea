// The Android app's web view can't open a print box or share a file, so the app
// provides both (mobile/android/.../BoothPrintPlugin.java). Null in a browser.
type NativePrint = {
  print(options: { data: string; widthMm: number; heightMm: number }): Promise<void>;
  share(options: { data: string; filename: string }): Promise<void>;
};

export function nativePrint(): NativePrint | null {
  const cap = (globalThis as { Capacitor?: { Plugins?: { BoothPrint?: NativePrint } } }).Capacitor;
  return cap?.Plugins?.BoothPrint ?? null;
}

export async function toBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}
