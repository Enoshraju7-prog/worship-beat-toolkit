import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Mark } from "@/components/icons.tsx";
import { Shop } from "@/components/shop.tsx";
import { HOME } from "@/lib/home.ts";
import { isOwner } from "@/lib/visitor.ts";

export const metadata: Metadata = { title: "Your shop: Worship Beats", robots: { index: false } };

export default async function Page() {
  if (HOME) notFound();
  return (
    <>
      <header className="top wrap"><a href="/" className="brand"><Mark /><b>Worship Beats</b></a></header>
      <main className="wrap shop">
        <h1>Your shop</h1>
        {(await isOwner()) ? <Shop /> : <p>This page is only for the owner of this site. Open your private link on this device first, then come back.</p>}
      </main>
    </>
  );
}
