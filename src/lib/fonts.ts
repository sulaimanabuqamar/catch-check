// IBM Plex Sans (Latin) and IBM Plex Sans Arabic, carried by the app itself (src/fonts, SIL Open Font License), so
// the text looks the same with no signal. The Latin font comes first; it has no Arabic letters, so Arabic text
// falls through to the Arabic font.
import localFont from "next/font/local";

export const plex = localFont({
  src: [
    { path: "../fonts/ibm-plex-sans-latin-400-normal.woff2", weight: "400" },
    { path: "../fonts/ibm-plex-sans-latin-600-normal.woff2", weight: "600" },
    { path: "../fonts/ibm-plex-sans-latin-700-normal.woff2", weight: "700" },
  ],
  variable: "--font-plex",
  display: "swap",
  adjustFontFallback: false,
});

export const plexArabic = localFont({
  src: [
    { path: "../fonts/ibm-plex-sans-arabic-arabic-400-normal.woff2", weight: "400" },
    { path: "../fonts/ibm-plex-sans-arabic-arabic-600-normal.woff2", weight: "600" },
    { path: "../fonts/ibm-plex-sans-arabic-arabic-700-normal.woff2", weight: "700" },
  ],
  variable: "--font-plex-ar",
  display: "swap",
  adjustFontFallback: false,
});

export const fontVars = `${plex.variable} ${plexArabic.variable}`;
