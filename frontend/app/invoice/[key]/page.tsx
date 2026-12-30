import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Mark } from "@/components/icons.tsx";
import { Print } from "@/components/print.tsx";
import { HOME } from "@/lib/home.ts";
import { invoice, number } from "@/lib/shop.ts";
import { both, each, songs } from "@/lib/talk.ts";

type Props = { params: Promise<{ key: string }> };
const find = cache(async (key: string) => (HOME ? null : invoice(decodeURIComponent(key))));
const day = (t: number) => new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });

// the title becomes the name of the PDF
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = await find((await params).key);
  return { title: s ? `Invoice ${number(s.no)}, Worship Beats` : "Invoice", robots: { index: false } };
}

export default async function Page({ params }: Props) {
  const s = await find((await params).key);
  if (!s) notFound();
  const amount = `₹${s.price.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;
  return (
    <main className="wrap">
      <article className="paper">
        <header><div><h1>Invoice</h1><p>{number(s.no)}</p></div><p className="brand"><Mark /><b>Worship Beats</b></p></header>
        {s.stopped && <p className="stopped">This sale was cancelled on {day(s.stopped)}.</p>}
        <div className="sides">
          <div><h2>From</h2><p><b>{s.seller.name}</b>{[...s.seller.address.split("\n"), s.seller.phone && `+${s.seller.phone}`, s.seller.mail].filter(Boolean).map((l) => <span key={l}>{l}</span>)}</p></div>
          <div><h2>To</h2><p><b>{s.buyer}</b></p></div>
          <div><h2>Date</h2><p>{day(s.at)}</p></div>
        </div>
        <table>
          <thead><tr><th>For</th><th>Amount</th></tr></thead>
          <tbody><tr><td>Worship Beats: {songs(both(s.songs))}, {each(s.songs)}<small>To use until {day(s.until)}</small></td><td>{amount}</td></tr></tbody>
          <tfoot><tr><th>Total</th><td>{amount}</td></tr></tfoot>
        </table>
        <p><b>Paid</b>{/^\d{12}$/.test(s.ref) ? " by UPI" : ""}. Reference number: {s.ref}</p>
        {s.seller.noGst && <p className="tax">No GST is charged. The seller is not registered for GST.</p>}
      </article>
      <Print />
    </main>
  );
}
