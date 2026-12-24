import type { Metadata, Viewport } from "next";
import { Mrs_Saint_Delafield, Sofia_Sans, Sofia_Sans_Extra_Condensed } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const body = Sofia_Sans({ subsets: ["latin"], variable: "--font-corps" });
const title = Sofia_Sans_Extra_Condensed({ subsets: ["latin"], variable: "--font-titre" });
const signature = Mrs_Saint_Delafield({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-signature",
  preload: false,
});

export const metadata: Metadata = {
  title: { default: "Rapports — Police municipale", template: "%s | Rapports PM" },
  description: "Dépôt sécurisé des rapports de tir, d’intervention et de saisie.",
  icons: { icon: "/logos/police-municipale.png", apple: "/logos/police-municipale.png" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#16213f" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="fr"
      data-scroll-behavior="smooth"
      className={`${body.variable} ${title.variable} ${signature.variable}`}
    >
      <body className="min-h-dvh font-sans antialiased">{children}</body>
    </html>
  );
}
