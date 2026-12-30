import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Demo } from "@/components/demo.tsx";
import { Foot } from "@/components/foot.tsx";
import { Greeting } from "@/components/greeting.tsx";
import { Paper } from "@/components/dots.tsx";
import { Header, MeProvider } from "@/components/me.tsx";
import { Us } from "@/components/us.tsx";
import { HOME } from "@/lib/home.ts";

export const metadata: Metadata = { title: "Our private page: Worship Beats", robots: { index: false } };

/** only for the owner and friends. On your own computer the first page takes YouTube links itself */
export default function Page() {
  if (HOME) notFound();
  return (
    <MeProvider>
      <Paper />
      <Header />
      <main className="wrap us">
        <div className="us-main shop">
          <div className="hello">
            <Greeting />
            <p className="lede">Paste a YouTube link or choose a file. The Mac at home does the work, and you open the beat here.</p>
          </div>
          <Us />
        </div>
        <Demo title="Play while you are here" />
      </main>
      <Foot />
    </MeProvider>
  );
}
