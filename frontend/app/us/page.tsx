import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Kit } from "@/components/kit.tsx";
import { Header, MeProvider } from "@/components/me.tsx";
import { Sticker } from "@/components/sticker.tsx";
import { Us } from "@/components/us.tsx";
import { HOME } from "@/lib/home.ts";

export const metadata: Metadata = { title: "Our private page: Worship Beats", robots: { index: false } };

/** only for the owner and friends. On your own computer the first page takes YouTube links itself */
export default function Page() {
  if (HOME) notFound();
  return (
    <MeProvider>
      <Header />
      <div className="stuck room-wall">
        <main className="wrap shop us">
          <div>
            <h1>Our private page</h1>
            <p className="lede">Paste a YouTube link or choose a file. The Mac at home does the work, and you open the beat here.</p>
          </div>
          <Us />
        </main>
        <div className="strip"><Sticker name="metronome" /><Sticker name="notes" /><Sticker name="sticks" /><Sticker name="cymbal" /><Sticker name="sampler" /><Sticker name="snare" /></div>
        <Kit />
      </div>
    </MeProvider>
  );
}
