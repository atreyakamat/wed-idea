import { describe, expect, it } from "vitest";
import { nativePrint, toBase64 } from "./native";

describe("native bridge", () => {
  it("is absent in a browser", () => {
    expect(nativePrint()).toBeNull();
  });

  it("encodes large files without losing bytes", async () => {
    const bytes = Uint8Array.from({ length: 100_000 }, (_, i) => i % 251);
    expect(await toBase64(new Blob([bytes]))).toBe(Buffer.from(bytes).toString("base64"));
  });
});
