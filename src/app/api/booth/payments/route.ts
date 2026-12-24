import { z } from "zod";
import { boothPost, uuid } from "@/lib/booth/server";
import { getEvent } from "@/lib/events/queries";
import { createClient } from "@/lib/supabase/server";

const body = z.object({
  eventId: uuid,
  guestId: uuid,
  id: uuid,
  method: z.enum(["cash", "upi"]),
  amountPaise: z.number().int().positive().max(10_000_000),
  paidAt: z.iso.datetime(),
  voided: z.boolean(),
});

/** Records or removes a payment. Money already taken can sync after the event closes. */
export async function POST(request: Request) {
  return boothPost(request, body, async ({ user, studio }, input) => {
    const event = await getEvent(studio.id, input.eventId);
    if (!event) throw new Error("Event not found.");
    const table = (await createClient()).from("guest_payments");
    const { error } = input.voided
      ? await table.delete().eq("id", input.id).eq("event_id", event.id)
      : await table.upsert({
          id: input.id,
          event_id: event.id,
          guest_id: input.guestId,
          amount_paise: input.amountPaise,
          method: input.method,
          paid_at: input.paidAt,
          created_by: user.id,
        });
    if (error) throw new Error("Couldn't save the payment.");
    return { ok: true };
  });
}
