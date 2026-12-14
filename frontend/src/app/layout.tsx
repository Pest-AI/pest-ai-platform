// Polices (lot 23) : titres en TeX Gyre Adventor (version libre de la Century Gothic de la charte,
// la même que l'app terrain), texte et tableaux en Inter, chiffres et identifiants en JetBrains Mono.
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";

import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";

import "./globals.css";

const gothic = localFont({
  src: [
    { path: "./fonts/texgyreadventor-regular.otf", weight: "400", style: "normal" },
    { path: "./fonts/texgyreadventor-bold.otf", weight: "700", style: "normal" },
  ],
  variable: "--font-gothic",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "PEST AI OS", template: "%s · PEST AI OS" },
  description: "L'identité numérique de chaque parcelle agricole : registre AgroID, campagnes et données terrain.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#184429" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={gothic.variable}>
      <body>{children}</body>
    </html>
  );
}
