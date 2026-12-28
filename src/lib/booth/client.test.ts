// How the booth reads the server's answers: stop and wait, or keep one visit and carry on.
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({}) }));

import { fetchConfig } from "./client";
import { OfflineError, SignedOutError } from "./sync";

const answer = (status: number, body = "{}") => vi.stubGlobal("fetch", async () => new Response(body, { status }));
const failure = () => fetchConfig().then(
  () => null,
  (e: Error) => e,
);

afterEach(() => vi.unstubAllGlobals());

describe("the server's answers", () => {
  it("one failed request is an error for that visit only, in plain words", async () => {
    answer(500, JSON.stringify({ error: "Something went wrong on our side." }));
    const e = await failure();
    expect(e).not.toBeInstanceOf(OfflineError);
    expect(e?.message).toBe("The server had a problem. It tries again by itself.");
  });

  it("a server that's down or busy counts as no signal", async () => {
    for (const status of [502, 503, 504, 429, 408]) {
      answer(status);
      expect(await failure()).toBeInstanceOf(OfflineError);
    }
  });

  it("signed out, and refused with a reason", async () => {
    answer(401);
    expect(await failure()).toBeInstanceOf(SignedOutError);
    answer(422, JSON.stringify({ error: "This event isn't live." }));
    expect((await failure())?.message).toBe("This event isn't live.");
  });
});
