// Police unique de la charte : Century Gothic, ou TeX Gyre Adventor (sa version libre, la même que
// l'app terrain) quand le poste ne l'a pas. Aucune autre police (décision du 14/12/2026).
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
