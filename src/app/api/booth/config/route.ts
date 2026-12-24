import { connection } from "next/server";
import { boothGet } from "@/lib/booth/server";
import type { BoothConfig } from "@/lib/booth/types";
import { toEventType } from "@/lib/booth/wording";
import { publicEnv } from "@/lib/env";
import { themeForEvent } from "@/lib/events/design";
import { listEvents } from "@/lib/events/queries";

/** The studio's live events, for the booth to keep on the device. */
export async function GET() {
  await connection();
  return boothGet(async ({ studio }): Promise<BoothConfig> => {
    const events = await listEvents(studio.id);
    return {
      organizationId: studio.id,
      siteUrl: publicEnv().NEXT_PUBLIC_SITE_URL,
      fetchedAt: new Date().toISOString(),
      events: events
        .filter((e) => e.status === "live")
        .map((e) => ({
          id: e.id,
          organizationId: e.organization_id,
          name: e.couple_names,
          type: toEventType(e.event_type),
          theme: themeForEvent(e),
          galleryExpiresAt: e.gallery_expires_at,
          printPricePaise: e.print_price_paise,
        })),
    };
  });
}
