import { z } from "zod";
import { boothPost, uuid } from "@/lib/booth/server";
import { liveEventFor, recordPhoto } from "@/lib/capture/server";
import { Refusal } from "@/lib/refusal";

const body = z.object({ eventId: uuid, guestId: uuid, photoId: uuid, width: z.number().int().positive(), height: z.number().int().positive() });

export async function POST(request: Request) {
  return boothPost(request, body, async ({ user, studio }, input) => {
    const event = await liveEventFor(studio, input.eventId);
    const saved = await recordPhoto(user, studio, event.id, input);
    if (!saved.ok) throw new Refusal(saved.error);
    return { ok: true };
  });
}
