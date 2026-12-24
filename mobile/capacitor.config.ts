import type { CapacitorConfig } from "@capacitor/cli";

// The app opens the booth on the live wed-idea site. Set WED_IDEA_URL when building, e.g.
// https://your-studio.netlify.app (no trailing slash). Without it, the app
// shows a clear message instead of a blank screen.
const siteUrl = (process.env.WED_IDEA_URL ?? "").trim().replace(/\/+$/, "");

const config: CapacitorConfig = {
  appId: "in.wedidea.studio",
  appName: "Wedding Pola",
  webDir: "www",
  // Opens straight into the booth; offline.html shows only if nothing can load.
  server: siteUrl ? { url: siteUrl, appStartPath: "/booth", errorPath: "offline.html", cleartext: false } : undefined,
  backgroundColor: "#1e1916",
};

export default config;
