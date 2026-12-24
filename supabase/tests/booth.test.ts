// Booth columns and payments.
import { beforeAll, describe, expect, it } from "vitest";
import { openTestDb } from "./db";

const OWNER = "aaaaaaaa-0000-0000-0000-000000000001";
const OTHER = "bbbbbbbb-0000-0000-0000-000000000001";
const PAYMENT = "dddddddd-0000-0000-0000-000000000001";

let t: Awaited<ReturnType<typeof openTestDb>>;
let event: string;
let guest: string;

const asOwner = <T>(sql: string) => t.as<T>("authenticated", OWNER, sql);

const pay = (id: string, amount: number, method = "cash", guestId = guest) =>
  `insert into public.guest_payments (id, event_id, guest_id, amount_paise, method, paid_at)
   values ('${id}', '${event}', '${guestId}', ${amount}, '${method}', now())`;

beforeAll(async () => {
  t = await openTestDb();
  await t.db.exec(`insert into auth.users values ('${OWNER}', 'a@studio.in'), ('${OTHER}', 'b@other.in')`);
  const org = (await asOwner<{ id: string }>("select public.create_organization('Studio', 'studio') as id"))[0].id;
  await t.as("authenticated", OTHER, "select public.create_organization('Other', 'other') as id");
  // Inserted as the database owner so plan and go-live rules don't get in the way.
  event = (
    await t.db.query<{ id: string }>(
      `insert into public.events (organization_id, slug, couple_names, starts_at, ends_at, gallery_expires_at, status)
       values ('${org}', 'pop-up', 'Saturday Market', now(), now() + interval '6 hours', now() + interval '8 days', 'live') returning id`,
    )
  ).rows[0].id;
  guest = (
    await asOwner<{ id: string }>(
      `insert into public.guests (event_id, code, phone_e164, consent_at) values ('${event}', 'A17', '+919812345678', now()) returning id`,
    )
  )[0].id;
});

describe("booth columns", () => {
  it("default to a wedding with no host fee", async () => {
    const rows = await asOwner<{ event_type: string; host_fee_paise: number }>("select event_type, host_fee_paise from public.events");
    expect(rows).toEqual([{ event_type: "wedding", host_fee_paise: 0 }]);
  });

  it("reject an unknown event type", async () => {
    await expect(t.db.exec(`update public.events set event_type = 'funeral'`)).rejects.toThrow();
  });
});

describe("booth payments", () => {
  it("are recorded once per device id", async () => {
    await asOwner(pay(PAYMENT, 14900));
    await expect(asOwner(pay(PAYMENT, 14900))).rejects.toThrow();
    expect(await t.count(OWNER, "public.guest_payments")).toBe(1);
  });

  it("must be a positive cash or UPI amount", async () => {
    await expect(asOwner(pay("dddddddd-0000-0000-0000-000000000002", 0))).rejects.toThrow();
    await expect(asOwner(pay("dddddddd-0000-0000-0000-000000000003", 100, "card"))).rejects.toThrow();
  });

  it("are hidden from other studios and visitors", async () => {
    expect(await t.count(OTHER, "public.guest_payments")).toBe(0);
    expect(await t.count(null, "public.guest_payments", "anon")).toBe(0);
    await expect(t.as("authenticated", OTHER, pay("dddddddd-0000-0000-0000-000000000004", 100))).rejects.toThrow();
  });
});
