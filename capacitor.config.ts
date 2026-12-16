import type { CapacitorConfig } from "@capacitor/cli";

const serverUrl = process.env.CAPACITOR_SERVER_URL?.trim();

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
