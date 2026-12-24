import type { Metadata } from "next";
import { BoothApp } from "./booth-app";

export const metadata: Metadata = { title: "Booth", robots: { index: false, follow: false } };

/**
 * The full-screen booth. This page is static and holds no one's data, so the
 * offline worker can keep it; the event list and guests live on the device.
 */
export default function BoothPage() {
  return <BoothApp />;
}
