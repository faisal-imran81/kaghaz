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
  appendUserAgent: "KaghazApp/1",
  // The fold polyfill writes CSS variables onto <html> before React hydrates,
  // which React reports as a mismatch. Kaghaz lays out the same on a fold.
  displayFeatures: { polyfill: false },
  server: {
    // The origin only: Capacitor keeps a link inside the app only when its
    // path starts with this URL's path, so a path here would send every other
    // page out to Safari.
    url: appUrl,
    // The app opens on the timeline, like any app on its main screen; signed
    // out, the server sends the reader to sign in. Capacitor needs a file at
    // the same path in webDir, hence native/www/timeline/index.html.
    appStartPath: "/timeline",
    errorPath: "offline.html",
    cleartext: local,
  },
  ios: {
    scheme: "App",
    contentInset: "never",
    preferredContentMode: "mobile",
    allowsLinkPreview: false,
    // Do not raise the keyboard on launch for a page that focuses a field.
    initialFocus: false,
    loggingBehavior: local ? "debug" : "none",
    webContentsDebuggingEnabled: local,
  },
  // Colours behind the page and the launch screen come from the "Paper"
  // colour in the iOS asset catalog, which has a light and a dark version.
  plugins: {
    SplashScreen: {
      // The page hides the launch screen once it has drawn; this is only the
      // fallback, so a page that never loads cannot leave it up for good.
      launchAutoHide: true,
      launchShowDuration: 3000,
      launchFadeOutDuration: 200,
      showSpinner: false,
    },
    Keyboard: {
      resize: "native",
    },
  },
};

export default config;
