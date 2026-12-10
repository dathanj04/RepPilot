import type { CapacitorConfig } from "@capacitor/cli";

const serverUrl = process.env.CAPACITOR_SERVER_URL?.trim() || "https://reppilot.app";

const config: CapacitorConfig = {
  appId: process.env.CAPACITOR_ANDROID_BUILD === "1" ? "com.reppilot.routesandlunches" : "com.reppilot.app",
  appName: "RepPilot",
  webDir: "mobile/www",
  appendUserAgent: " RepPilotNative/1.0",
  server: {
    url: serverUrl,
    androidScheme: "https",
  },
  ios: {
    contentInset: "automatic",
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;
