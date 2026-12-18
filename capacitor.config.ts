import type { CapacitorConfig } from "@capacitor/cli";

const DEFAULT_CAPACITOR_SERVER_URL = "https://jejak-hadir-amber.vercel.app";
const serverUrl =
  process.env.CAPACITOR_SERVER_URL?.trim() || DEFAULT_CAPACITOR_SERVER_URL;

const config: CapacitorConfig = {
  appId: "id.sch.sdn1.absensi",
  appName: "Jejak Hadir",
  webDir: "cap-shell",
  android: {
    appendUserAgent: "JejakHadirApp/1.0",
    allowMixedContent: Boolean(serverUrl?.startsWith("http://")),
    webContentsDebuggingEnabled: false,
  },
  ...(serverUrl
    ? {
        server: {
          url: serverUrl,
          cleartext: serverUrl.startsWith("http://"),
          androidScheme: "https",
        },
      }
    : {}),
};

export default config;
