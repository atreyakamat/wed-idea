import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { PaymentMethod } from "./types";

/** Booth money for an event across all devices. RLS limits it to members. */
export async function paymentTotals(eventId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.from("guest_payments").select("amount_paise, method").eq("event_id", eventId).limit(5000);
  if (error) throw new Error(`Couldn't load payments: ${error.message}`);
  const out = { cash: 0, upi: 0, total: 0 };
  for (const row of data as { amount_paise: number; method: PaymentMethod }[]) {
    out[row.method] += row.amount_paise;
    out.total += row.amount_paise;
  }
  return out;
}
