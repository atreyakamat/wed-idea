"use server";

import { requireStudio } from "@/lib/auth";
import { UUID_PATTERN } from "@/lib/capture/photos";
import { toCaptureGuest } from "@/lib/capture/queries";
import { findOrCreateGuest, liveEventFor, recordPhoto, type PhotoInput } from "@/lib/capture/server";
import type { StartGuestState } from "@/lib/capture/types";
import { normalizePhone } from "@/lib/domain/phone";
import { formText } from "@/lib/form-data";
import { createClient } from "@/lib/supabase/server";

async function liveEvent(eventId: string) {
  const { user, studio } = await requireStudio();
  const event = await liveEventFor(studio, eventId);
  return { user, studio, event };
}

function parseGuestForm(formData: FormData) {
  const values = { phone: formText(formData, "phone"), name: formText(formData, "name") };
  const fieldErrors: Record<string, string> = {};
  const phone = normalizePhone(values.phone);
  if (!phone) fieldErrors.phone = "Enter a WhatsApp number, like 98123 45678";
  if (values.name.length > 120) fieldErrors.name = "Keep the name under 120 characters";
  if (formData.get("consent") !== "on") fieldErrors.consent = "The guest needs to agree first";
  return { values, phone, fieldErrors };
}

/**
 * Starts (or resumes) a guest by WhatsApp number. Returning guests keep
 * their code and gallery link; new guests get a fresh code.
 */
export async function startGuest(eventId: string, _prev: StartGuestState, formData: FormData): Promise<StartGuestState> {
  const { values, phone, fieldErrors } = parseGuestForm(formData);
  if (Object.keys(fieldErrors).length || !phone) return { error: null, fieldErrors, values };

  try {
    const { event } = await liveEvent(eventId);
    const found = await findOrCreateGuest(event.id, phone, values.name, new Date().toISOString());
    return { error: null, guest: toCaptureGuest(found.row), returning: found.returning };
  } catch (e) {
    return { error: (e as Error).message, values };
  }
}

export async function savePhoto(eventId: string, input: PhotoInput): Promise<{ ok: true } | { ok: false; error: string }> {
  const { user, studio, event } = await liveEvent(eventId);
  return recordPhoto(user, studio, event.id, input);
}

export async function markLinkSent(eventId: string, guestId: string): Promise<void> {
  const { event } = await liveEvent(eventId);
  if (!UUID_PATTERN.test(guestId)) return;
  const supabase = await createClient();
  await supabase.from("guests").update({ link_sent_at: new Date().toISOString() }).eq("id", guestId).eq("event_id", event.id);
}
