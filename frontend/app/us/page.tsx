import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Header, MeProvider } from "@/components/me.tsx";
import { Us } from "@/components/us.tsx";
import { HOME } from "@/lib/home.ts";

export const metadata: Metadata = { title: "Our private page: Worship Beats", robots: { index: false } };

/** only for the owner and friends. On your own computer the first page takes YouTube links itself */
export default function Page() {
  if (HOME) notFound();
  return (
    <MeProvider>
      <Header />
      <main className="wrap shop us">
        <div>
          <h1>Our private page</h1>
          <p className="lede">Paste a YouTube link or choose a file. The Mac at home does the work, and you open the beat here.</p>
        </div>
        <Us />
      </main>
    </MeProvider>
  );
}
