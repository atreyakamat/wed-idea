// Browser-only: the booth's calls to the server.
import { photoPaths } from "@/lib/capture/photos";
import { createClient } from "@/lib/supabase/client";
import { OfflineError, SignedOutError, type BoothApi } from "./sync";
import type { BoothConfig, ServerGuest } from "./types";

const TIMEOUT_MS = 20_000;

async function request<T>(url: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: body ? "POST" : "GET",
      headers: body ? { "content-type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new OfflineError("No connection.");
  }
  if (res.status === 401) throw new SignedOutError("Sign in again to upload.");
  // One bad visit can't hold up the rest: this one is kept and tried again, and the others go on.
  if (res.status === 500) throw new Error("The server had a problem. It tries again by itself.");
  if (res.status > 500 || res.status === 408 || res.status === 429) throw new OfflineError("The server didn't answer.");
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  // A venue Wi-Fi sign-in page answers 200 with HTML.
  if (!data) throw new OfflineError("No connection.");
  if (!res.ok) throw new Error(data.error ?? "The server refused this.");
  return data;
}

export const fetchConfig = () => request<BoothConfig>("/api/booth/config");

/** Storage says this when an earlier try already got the file there. */
const alreadyThere = (error: { message: string; statusCode?: string } | null) =>
  !error || error.statusCode === "409" || /already exists|duplicate/i.test(error.message);

export const boothApi: BoothApi = {
  startGuest: async (v) => {
    const { guest } = await request<{ guest: ServerGuest }>("/api/booth/guests", {
      eventId: v.eventId,
      phone: v.phone,
      name: v.name,
      consentAt: v.consentAt,
    });
    return guest;
  },
  uploadPhoto: async (v, guest) => {
    const paths = photoPaths(v.organizationId, v.eventId, guest.id, v.photo.id);
    const bucket = createClient().storage.from("event-photos");
    const options = { contentType: "image/jpeg", upsert: false, cacheControl: "31536000" };
    const results = await Promise.all([
      bucket.upload(paths.full, v.photo.full, options),
      bucket.upload(paths.thumb, v.photo.thumb, options),
    ]);
    // The server checks both files exist before recording the photo, which
    // also tells a real refusal apart from a lost connection.
    const failed = results.some((r) => !alreadyThere(r.error as { message: string; statusCode?: string } | null));
    try {
      await request("/api/booth/photos", {
        eventId: v.eventId,
        guestId: guest.id,
        photoId: v.photo.id,
        width: v.photo.width,
        height: v.photo.height,
      });
    } catch (e) {
      if (failed && !(e instanceof SignedOutError)) throw new OfflineError("Upload didn't finish.");
      throw e;
    }
  },
  savePayment: async (v, guest, payment) => {
    await request("/api/booth/payments", {
      eventId: v.eventId,
      guestId: guest.id,
      id: payment.id,
      method: payment.method,
      amountPaise: payment.amountPaise,
      paidAt: payment.at,
      voided: payment.voided,
    });
  },
};
