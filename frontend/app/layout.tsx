import type { Metadata, Viewport } from "next";
import { Geist_Mono, Inter, JetBrains_Mono, Manrope, Space_Grotesk } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const a = Space_Grotesk({ subsets: ["latin"], weight: ["500", "700"], variable: "--font-a", preload: false });
const b = Inter({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-b", preload: false });
const c = JetBrains_Mono({ subsets: ["latin"], weight: ["500", "700"], variable: "--font-c", preload: false });
const d = Manrope({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-d", preload: false });
const e = Geist_Mono({ subsets: ["latin"], weight: ["500", "600"], variable: "--font-e", preload: false });

const site = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000";
const text = "Choose a song and the part you want. Get one Remixlive file with the beats and the fillers on separate pads, or the music without the voice.";
export const metadata: Metadata = {
  metadataBase: new URL(site), title: "Worship Beats: turn a song into Remixlive pads", description: text,
  openGraph: { title: "Worship Beats", description: text, type: "website", url: "/" }, twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f4efe3" }, { media: "(prefers-color-scheme: dark)", color: "#131211" }] };

// before the first paint, so the page never flashes in the wrong colours
const early = `try{var t=localStorage.theme;document.documentElement.dataset.theme=t==="light"||t==="dark"?t:matchMedia("(prefers-color-scheme:dark)").matches?"dark":"light"}catch(e){document.documentElement.dataset.theme="light"}`;

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={[a, b, c, d, e].map((f) => f.variable).join(" ")} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: early }} /></head>
      <body>{children}</body>
    </html>
  );
}
