// Guest and photo writes shared by the capture screen and the booth.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SessionUser, Studio } from "@/lib/auth";
import { photoPaths, UUID_PATTERN } from "@/lib/capture/photos";
import { GUEST_COLUMNS, toCaptureGuest } from "@/lib/capture/queries";
import { pickGuestCode } from "@/lib/domain/guest-code";
import { getEvent } from "@/lib/events/queries";
import { Refusal } from "@/lib/refusal";
import { accessFor, blockedMessage, canCapture, friendlyDbError } from "@/lib/studio/status";
import { createClient } from "@/lib/supabase/server";

export type GuestRow = Parameters<typeof toCaptureGuest>[0];

/**
 * Any studio member (operators included) can capture, but only at a live
 * event, and only while the studio's plan allows it (a live wedding always
 * finishes, unless the studio is suspended).
 */
export async function liveEventFor(studio: Studio, eventId: string) {
  const event = await getEvent(studio.id, eventId);
  if (!event) throw new Refusal("Event not found.");
  if (event.status !== "live") throw new Refusal("This event isn't live, so capture is closed.");
  if (!canCapture(studio, { status: event.status, endsAt: event.ends_at })) {
    throw new Refusal(blockedMessage(accessFor(studio)) ?? "Capture is closed.");
  }
  return event;
}

async function findGuest(supabase: SupabaseClient, eventId: string, phone: string) {
  const { data, error } = await supabase
    .from("guests")
    .select(GUEST_COLUMNS)
    .eq("event_id", eventId)
    .eq("phone_e164", phone)
    .maybeSingle<GuestRow>();
  if (error) throw new Error("Couldn't look up the guest. Try again.");
  return data;
}

/** Updates the guest's name if a new one was typed; keeps the old row otherwise. */
async function refreshName(supabase: SupabaseClient, row: GuestRow, name: string): Promise<GuestRow> {
  if (!name || name === row.name) return row;
  const { data, error } = await supabase.from("guests").update({ name }).eq("id", row.id).select(GUEST_COLUMNS).single<GuestRow>();
  return error ? row : data;
}

/**
 * Starts (or resumes) a guest by phone number. Inserts a new guest with an
 * unused code, retrying when two operators race for the same code or number.
 */
export async function findOrCreateGuest(
  eventId: string,
  phone: string,
  name: string,
  consentAt: string,
): Promise<{ row: GuestRow; returning: boolean }> {
  const supabase = await createClient();
  const existing = await findGuest(supabase, eventId, phone);
  if (existing) return { row: await refreshName(supabase, existing, name), returning: true };

  for (let attempt = 0; attempt < 5; attempt++) {
    const taken = await supabase.from("guests").select("code").eq("event_id", eventId);
    if (taken.error) break;

    const code = pickGuestCode(new Set(taken.data.map((g) => g.code)));
    const inserted = await supabase
      .from("guests")
      .insert({ event_id: eventId, code, phone_e164: phone, name: name || null, consent_at: consentAt })
      .select(GUEST_COLUMNS)
      .single<GuestRow>();

    if (!inserted.error) return { row: inserted.data, returning: false };
    const friendly = friendlyDbError(inserted.error);
    if (friendly) throw new Refusal(friendly);
    if (inserted.error.code !== "23505") break;

    const raced = await findGuest(supabase, eventId, phone);
    if (raced) return { row: raced, returning: true };
  }
  throw new Error("Couldn't create the guest. Try again.");
}

export type PhotoInput = { guestId: string; photoId: string; width: number; height: number };

/**
 * Records a photo after the browser has uploaded its two files. Paths are
 * rebuilt here from ids, never taken from the client. Safe to repeat.
 */
export async function recordPhoto(
  user: SessionUser,
  studio: Studio,
  eventId: string,
  input: PhotoInput,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!UUID_PATTERN.test(input.guestId) || !UUID_PATTERN.test(input.photoId)) return { ok: false, error: "Invalid photo." };
  if (!Number.isInteger(input.width) || !Number.isInteger(input.height) || input.width < 1 || input.height < 1) {
    return { ok: false, error: "Invalid photo size." };
  }

  const paths = photoPaths(studio.id, eventId, input.guestId, input.photoId);
  const supabase = await createClient();

  // The upload must actually exist before we record it.
  const folder = paths.full.slice(0, paths.full.lastIndexOf("/"));
  const listed = await supabase.storage.from("event-photos").list(folder, { search: input.photoId });
  const names = new Set((listed.data ?? []).map((f) => f.name));
  if (!names.has(`${input.photoId}.jpg`) || !names.has(`${input.photoId}.thumb.jpg`)) {
    return { ok: false, error: "Upload didn't finish. Try that photo again." };
  }

  const { error } = await supabase.from("photos").insert({
    id: input.photoId,
    event_id: eventId,
    guest_id: input.guestId,
    storage_path: paths.full,
    thumb_path: paths.thumb,
    width: input.width,
    height: input.height,
    created_by: user.id,
  });
  if (error && error.code !== "23505") return { ok: false, error: friendlyDbError(error) ?? "Couldn't save the photo. Try again." };
  return { ok: true };
}
