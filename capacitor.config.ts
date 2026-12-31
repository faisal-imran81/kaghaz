import type { CapacitorConfig } from "@capacitor/cli";

// The iPhone app is a native shell around the Kaghaz web app. Reading bills,
// signing in and saving all happen on the server, so the shell loads the
// server's pages and adds what only a phone app can do (status bar, launch
// screen, haptics, swipe back).
//
// KAGHAZ_APP_URL picks the server: the live site by default, or the local dev
// server for testing in the Simulator (npm run ios:dev).
const appUrl = process.env.KAGHAZ_APP_URL ?? "https://kaghaz-jet.vercel.app";
const local = appUrl.startsWith("http://");

const config: CapacitorConfig = {
  appId: "app.kaghaz",
  appName: "Kaghaz",
  // Only the page shown when the server cannot be reached lives in the app.
  webDir: "native/www",
  backgroundColor: "#eff1ec",
  appendUserAgent: "KaghazApp/1",
  server: {
    url: appUrl,
    errorPath: "offline.html",
    cleartext: local,
  },
  ios: {
    scheme: "App",
    contentInset: "never",
    preferredContentMode: "mobile",
    allowsLinkPreview: false,
    loggingBehavior: local ? "debug" : "none",
    webContentsDebuggingEnabled: local,
  },
  plugins: {
    SplashScreen: {
      // The page hides the launch screen once it has drawn; this is only the
      // fallback, so a page that never loads cannot leave it up for good.
      launchAutoHide: true,
      launchShowDuration: 3000,
      launchFadeOutDuration: 200,
      backgroundColor: "#eff1ec",
      showSpinner: false,
    },
    Keyboard: {
      resize: "native",
    },
  },
};

export default config;
