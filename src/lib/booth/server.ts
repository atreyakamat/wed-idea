// The booth's API routes: who is calling, and safe answers.
import "server-only";
import { z } from "zod";
import { listStudios, type SessionUser, type Studio } from "@/lib/auth";
import { Refusal } from "@/lib/refusal";
import { createClient } from "@/lib/supabase/server";

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

/** Cross-site pages can't send JSON here with the user's cookies. */
function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  return !origin || (URL.canParse(origin) && new URL(origin).host === host);
}

async function session(): Promise<{ user: SessionUser; studio: Studio } | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  const user: SessionUser = { id: claims.sub, email: null, aal: claims.aal === "aal2" ? "aal2" : "aal1" };
  const [studio] = await listStudios(user.id);
  return studio ? { user, studio } : null;
}

export async function boothGet(run: (s: { user: SessionUser; studio: Studio }) => Promise<unknown>): Promise<Response> {
  const s = await session();
  if (!s) return json({ error: "Sign in again." }, 401);
  return json(await run(s));
}

/**
 * A booth write. Refusals the operator can act on answer 422 with the reason;
 * anything unexpected is a 500, which the booth retries.
 */
export async function boothPost<T>(
  request: Request,
  schema: z.ZodType<T>,
  run: (s: { user: SessionUser; studio: Studio }, body: T) => Promise<unknown>,
): Promise<Response> {
  if (!sameOrigin(request) || !request.headers.get("content-type")?.startsWith("application/json")) {
    return json({ error: "Not allowed." }, 403);
  }
  const s = await session();
  if (!s) return json({ error: "Sign in again." }, 401);
  const body = schema.safeParse(await request.json().catch(() => null));
  if (!body.success) return json({ error: "That doesn't look right." }, 422);
  try {
    return json(await run(s, body.data));
  } catch (e) {
    if (e instanceof Refusal) return json({ error: e.message }, 422);
    console.error("Booth write failed", e);
    return json({ error: "Something went wrong on our side." }, 500);
  }
}

export const uuid = z.uuid();
