// Browser-only: visits and the last known event list, kept in IndexedDB.
import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { VisitStore } from "./sync";
import type { BoothConfig, Visit } from "./types";

interface BoothDb extends DBSchema {
  visits: { key: string; value: Visit };
  meta: { key: "config"; value: BoothConfig };
}

let opened: Promise<IDBPDatabase<BoothDb>> | null = null;

function db() {
  opened ??= openDB<BoothDb>("booth", 1, {
    upgrade(d) {
      d.createObjectStore("visits", { keyPath: "id" });
      d.createObjectStore("meta");
    },
  });
  return opened;
}

export const visitStore: VisitStore & { put(v: Visit): Promise<void>; remove(id: string): Promise<void> } = {
  list: async () => (await db()).getAll("visits"),
  put: async (v) => {
    await (await db()).put("visits", v);
  },
  remove: async (id) => {
    await (await db()).delete("visits", id);
  },
  update: async (id, change) => {
    const tx = (await db()).transaction("visits", "readwrite");
    const current = await tx.store.get(id);
    const next = current ? change(current) : null;
    if (next) await tx.store.put(next);
    await tx.done;
    return next;
  },
};

export const loadConfig = async () => (await (await db()).get("meta", "config")) ?? null;
export const saveConfig = async (config: BoothConfig) => {
  await (await db()).put("meta", config, "config");
};
