import { describe, expect, it } from "vitest";
import { OfflineError, SignedOutError, syncAll, type BoothApi, type VisitStore } from "./sync";
import type { Visit } from "./types";
import { dayTotal, expiredVisits, markPaid, markUploaded, needsUpload, undoPaid } from "./visits";
import { occasion } from "./wording";

function visit(n: number, extra: Partial<Visit> = {}): Visit {
  return {
    id: `v${n}`,
    eventId: "e1",
    organizationId: "o1",
    createdAt: new Date(Date.UTC(2026, 11, 26, 10, n)).toISOString(),
    status: "ready",
    photo: { id: `p${n}`, full: new Blob(), thumb: new Blob(), width: 1800, height: 2400, uploaded: false },
    phone: `+9198123${String(n).padStart(5, "0")}`,
    name: "",
    consentAt: "2026-12-26T10:00:00.000Z",
    guest: null,
    payment: null,
    prints: 0,
    linkSentAt: null,
    error: null,
    ...extra,
  };
}

function memoryStore(visits: Visit[]) {
  const map = new Map(visits.map((v) => [v.id, v]));
  const store: VisitStore = {
    list: async () => [...map.values()],
    update: async (id, change) => {
      const v = map.get(id);
      if (!v) return null;
      const next = change(v);
      map.set(id, next);
      return next;
    },
  };
  return { store, map };
}

/** A server that keeps what it was sent, and can lose the signal. */
function fakeServer() {
  const net = { online: true, dropEvery: 0, calls: 0 };
  const guests = new Set<string>();
  const photos = new Set<string>();
  const uploads: string[] = [];
  const payments = new Map<string, number>();
  const reach = () => {
    net.calls += 1;
    if (!net.online) throw new OfflineError();
  };
  /** The server does the work, then the reply is lost. */
  const reply = () => {
    if (net.dropEvery && net.calls % net.dropEvery === 0) throw new OfflineError();
  };
  const api: BoothApi = {
    startGuest: async (v) => {
      reach();
      guests.add(v.phone);
      reply();
      return { id: `g-${v.phone}`, code: "A01", accessToken: "t" };
    },
    uploadPhoto: async (_v, _g, photo) => {
      reach();
      uploads.push(photo.id);
      photos.add(photo.id);
      reply();
    },
    savePayment: async (_v, _g, p) => {
      reach();
      if (p.voided) payments.delete(p.id);
      else payments.set(p.id, p.amountPaise);
      reply();
    },
  };
  return { api, net, guests, photos, uploads, payments };
}

describe("20 guests in a row", () => {
  it("loses nothing when the signal is off for some and replies go missing", async () => {
    const server = fakeServer();
    const { store, map } = memoryStore([]);
    for (let n = 1; n <= 20; n++) {
      const v = markPaid(visit(n), "cash", 10_000, () => `pay${n}`);
      map.set(v.id, v);
      server.net.online = n % 3 !== 0 && !(n >= 8 && n <= 13);
      server.net.dropEvery = 5;
      await syncAll(store, server.api);
    }
    server.net.online = true;
    for (let i = 0; i < 40 && [...map.values()].some(needsUpload); i++) await syncAll(store, server.api);

    expect([...map.values()].filter(needsUpload)).toHaveLength(0);
    expect(server.guests.size).toBe(20);
    expect(server.photos.size).toBe(20);
    expect(server.payments.size).toBe(20);
  });
});

describe("syncAll", () => {
  it("never sends a draft", async () => {
    const server = fakeServer();
    await syncAll(memoryStore([visit(1, { status: "draft" })]).store, server.api);
    expect(server.net.calls).toBe(0);
  });

  it("keeps a refused visit with its reason and carries on", async () => {
    const server = fakeServer();
    const { store, map } = memoryStore([visit(1), visit(2)]);
    const api: BoothApi = {
      ...server.api,
      startGuest: async (v) => {
        if (v.id === "v1") throw new Error("This event isn't live.");
        return server.api.startGuest(v);
      },
    };
    expect(await syncAll(store, api)).toEqual({ uploaded: 1, failed: 1, stopped: null });
    expect(map.get("v1")?.error).toBe("This event isn't live.");
    expect(needsUpload(map.get("v1")!)).toBe(true);
  });

  it("stops when the operator has been signed out", async () => {
    const server = fakeServer();
    const api: BoothApi = { ...server.api, startGuest: async () => Promise.reject(new SignedOutError()) };
    expect((await syncAll(memoryStore([visit(1)]).store, api)).stopped).toBe("signed-out");
  });

  it("sends a payment again if it was undone while on its way", async () => {
    const server = fakeServer();
    const { store, map } = memoryStore([markPaid(visit(1), "upi", 5_000, () => "pay1")]);
    const api: BoothApi = {
      ...server.api,
      savePayment: async (v, g, p) => {
        await server.api.savePayment(v, g, p);
        if (!p.voided) map.set("v1", undoPaid(map.get("v1")!));
      },
    };
    await syncAll(store, api);
    expect(needsUpload(map.get("v1")!)).toBe(true);
    await syncAll(store, api);
    expect(server.payments.size).toBe(0);
    expect(needsUpload(map.get("v1")!)).toBe(false);
  });
});

describe("strips", () => {
  const shot = (id: string) => ({ ...visit(1).photo, id });
  const strip = () => visit(1, { strip: "wedding", photo: shot("s1"), more: [shot("s2"), shot("s3"), shot("s4")] });

  it("uploads every photo on the strip, and none twice after the signal drops", async () => {
    const server = fakeServer();
    const { store, map } = memoryStore([strip()]);
    let left = 2;
    const api: BoothApi = {
      ...server.api,
      uploadPhoto: async (v, g, photo) => {
        if (left-- <= 0) throw new OfflineError();
        return server.api.uploadPhoto(v, g, photo);
      },
    };
    expect((await syncAll(store, api)).stopped).toBe("offline");
    expect(needsUpload(map.get("v1")!)).toBe(true);
    await syncAll(store, server.api);
    expect(server.uploads).toEqual(["s1", "s2", "s3", "s4"]);
    expect(needsUpload(map.get("v1")!)).toBe(false);
  });

  it("stays on the phone until its last photo is uploaded", () => {
    const guest = { id: "g", code: "A01", accessToken: "t" };
    const almost = ["s1", "s2", "s3"].reduce(markUploaded, { ...strip(), guest });
    const later = new Date("2027-02-01T00:00:00Z");
    expect(expiredVisits([almost], later)).toEqual([]);
    expect(expiredVisits([markUploaded(almost, "s4")], later)).toEqual(["v1"]);
  });
});

describe("money", () => {
  const now = new Date("2026-12-26T12:00:00Z");
  const paid = (n: number, method: "cash" | "upi", amount: number) => markPaid(visit(n), method, amount, () => `pay${n}`, now);

  it("totals today's payments for this event, without undone ones", () => {
    const visits = [paid(1, "cash", 10_000), paid(2, "upi", 15_000), undoPaid(paid(3, "cash", 10_000)), { ...paid(4, "cash", 10_000), eventId: "e2" }];
    expect(dayTotal(visits, "e1", now)).toEqual({ cash: 10_000, upi: 15_000, total: 25_000, guests: 2 });
  });

  it("needs an amount", () => {
    expect(() => markPaid(visit(1), "cash", 0, () => "x")).toThrow();
  });

  it("only drops old visits that are fully uploaded", () => {
    const done = visit(1, { guest: { id: "g", code: "A01", accessToken: "t" }, photo: { ...visit(1).photo, uploaded: true } });
    expect(expiredVisits([done, visit(2), visit(3, { status: "draft" })], new Date("2027-02-01T00:00:00Z"))).toEqual(["v1"]);
  });
});

describe("wording", () => {
  it("matches the kind of event", () => {
    expect(occasion("wedding", "Priya & Rahul")).toBe("Priya & Rahul's wedding");
    expect(occasion("birthday", "Anya")).toBe("Anya's birthday");
    expect(occasion("birthday", "Anya turns 5")).toBe("Anya turns 5");
    expect(occasion("popup", "Sunday Market")).toBe("Sunday Market");
  });
});
