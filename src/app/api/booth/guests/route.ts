import { z } from "zod";
import { boothPost, uuid } from "@/lib/booth/server";
import { findOrCreateGuest, liveEventFor } from "@/lib/capture/server";
import { normalizePhone } from "@/lib/domain/phone";
import { Refusal } from "@/lib/refusal";

const body = z.object({ eventId: uuid, phone: z.string().max(30), name: z.string().trim().max(120), consentAt: z.iso.datetime() });

export async function POST(request: Request) {
  return boothPost(request, body, async ({ studio }, input) => {
    const phone = normalizePhone(input.phone);
    if (!phone) throw new Refusal("That WhatsApp number isn't valid.");
    const event = await liveEventFor(studio, input.eventId);
    // A phone with a fast clock must not record consent in the future.
    const consentAt = new Date(Math.min(Date.parse(input.consentAt), Date.now())).toISOString();
    const { row } = await findOrCreateGuest(event.id, phone, input.name, consentAt);
    return { guest: { id: row.id, code: row.code, accessToken: row.access_token } };
  });
}
