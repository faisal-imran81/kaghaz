import { IBM_Plex_Mono } from "next/font/google";

/** The typewriter face of a printed bill. Loaded only on pages that show one. */
export const printFont = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
});
