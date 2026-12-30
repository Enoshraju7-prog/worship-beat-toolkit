import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Mark } from "@/components/icons.tsx";
import { Reports } from "@/components/reports.tsx";
import { HOME } from "@/lib/home.ts";
import { isOwner } from "@/lib/visitor.ts";

export const metadata: Metadata = { title: "Reports: Worship Beats", robots: { index: false } };

export default async function Page() {
  if (HOME) notFound();
  return (
    <>
      <header className="top wrap"><a href="/" className="brand"><Mark /><b>Worship Beats</b></a></header>
      <main className="wrap shop">
        <h1>Reports</h1>
        {(await isOwner()) ? <Reports /> : <p>This page is only for the owner of this site. Sign in on the first page, then come back.</p>}
      </main>
    </>
  );
}
