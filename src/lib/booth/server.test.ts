// What a booth phone is told when a write goes wrong.
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ listStudios: async () => [{ id: "s1" }] }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getClaims: async () => ({ data: { claims: { sub: "u1" } } }) } }),
}));

import { Refusal } from "@/lib/refusal";
import { boothPost } from "./server";

const post = (run: () => Promise<unknown>, headers: Record<string, string> = {}) =>
  boothPost(
    new Request("https://studio.test/api/booth/payments", {
      method: "POST",
      headers: { "content-type": "application/json", host: "studio.test", ...headers },
      body: "{}",
    }),
    z.object({}),
    run,
  );

afterEach(() => vi.restoreAllMocks());

describe("boothPost", () => {
  it("answers a refusal with its reason", async () => {
    const res = await post(async () => {
      throw new Refusal("This event isn't live, so capture is closed.");
    });
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({ error: "This event isn't live, so capture is closed." });
  });

  it("answers anything unexpected with a 500 and keeps the details on the server", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await post(async () => {
      throw new Error("connection to 10.0.0.7 failed");
    });
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain("10.0.0.7");
    expect(log).toHaveBeenCalledTimes(1);
  });

  it("turns away other sites, and a page that hides where it is", async () => {
    const run = async () => ({ ok: true });
    expect((await post(run, { origin: "https://studio.test" })).status).toBe(200);
    expect((await post(run, { origin: "https://evil.test" })).status).toBe(403);
    expect((await post(run, { origin: "null" })).status).toBe(403);
  });
});
