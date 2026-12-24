"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { boothApi, fetchConfig } from "@/lib/booth/client";
import { loadConfig, saveConfig, visitStore } from "@/lib/booth/store";
import { SignedOutError, syncAll } from "@/lib/booth/sync";
import type { BoothConfig, Visit } from "@/lib/booth/types";
import { expiredVisits } from "@/lib/booth/visits";

const RETRY_MS = 20_000;
const REFRESH_MS = 5 * 60_000;

/** The booth's saved state: events, visits, and uploading in the background. */
export function useBooth() {
  const [config, setConfig] = useState<BoothConfig | null>(null);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [loading, setLoading] = useState(true);
  const [signedOut, setSignedOut] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const running = useRef(false);
  const again = useRef(false);

  const reload = useCallback(async () => setVisits(await visitStore.list()), []);

  const sync = useCallback(async () => {
    if (running.current) {
      again.current = true;
      return;
    }
    running.current = true;
    try {
      do {
        again.current = false;
        const run = async () => {
          const result = await syncAll(visitStore, boothApi);
          if (result.stopped === "signed-out") setSignedOut(true);
          else if (result.uploaded || result.failed) setSignedOut(false);
        };
        // One uploader at a time, even with the booth open in two tabs.
        if (navigator.locks) await navigator.locks.request("booth-sync", run);
        else await run();
        await reload();
      } while (again.current);
    } finally {
      running.current = false;
    }
  }, [reload]);

  const refreshConfig = useCallback(async () => {
    try {
      const fresh = await fetchConfig();
      await saveConfig(fresh);
      setConfig(fresh);
      setSignedOut(false);
    } catch (e) {
      // No signal: carry on with what the phone already has.
      if (e instanceof SignedOutError) setSignedOut(true);
    }
  }, []);

  useEffect(() => {
    const start = async () => {
      try {
        void navigator.storage?.persist?.();
        setConfig(await loadConfig());
        const all = await visitStore.list();
        for (const id of expiredVisits(all)) await visitStore.remove(id);
        await reload();
        await refreshConfig();
        void sync();
      } catch {
        setStorageError("This browser can't save photos on the phone. Leave private browsing and try again.");
      } finally {
        setLoading(false);
      }
    };
    void start();
    const online = () => {
      void refreshConfig();
      void sync();
    };
    window.addEventListener("online", online);
    const retry = setInterval(() => void sync(), RETRY_MS);
    const refresh = setInterval(() => void refreshConfig(), REFRESH_MS);
    return () => {
      window.removeEventListener("online", online);
      clearInterval(retry);
      clearInterval(refresh);
    };
  }, [refreshConfig, reload, sync]);

  const put = useCallback(
    async (visit: Visit) => {
      await visitStore.put(visit);
      await reload();
    },
    [reload],
  );

  const change = useCallback(
    async (id: string, fn: (v: Visit) => Visit) => {
      await visitStore.update(id, fn);
      await reload();
    },
    [reload],
  );

  const remove = useCallback(
    async (id: string) => {
      await visitStore.remove(id);
      await reload();
    },
    [reload],
  );

  return { config, visits, loading, signedOut, storageError, sync, put, change, remove };
}
