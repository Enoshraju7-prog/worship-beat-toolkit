"use client";
// The owner's page, made for a phone: a payment came in, so make the code and send it together with the invoice.
// The price and the number of songs can be changed here at any time. Codes and invoices that exist already stay as they are.
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { both, each, send, songs, type Songs } from "@/lib/talk.ts";

type Settings = { open: boolean; price: number; songs: Songs; days: number; upi: string; name: string; address: string; phone: string; mail: string; noGst: boolean };
type Sale = { no: number; number: string; code: string; at: number; buyer: string; ref: string; price: number; songs: Songs; until: number; stopped?: number; used?: number; invoice: string };
type All = { settings: Settings; sales: Sale[]; count: number; minutes: { used: number; all: number } };
type Note = { text: string; good?: boolean } | null;

const day = (t: number) => new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Asia/Kolkata" });
const shown = (code: string) => `${code.slice(0, 5)}-${code.slice(5)}`;
const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const message = (s: Sale) => `Thank you, ${s.buyer}! Your payment of ${rupees(s.price)} has arrived.

Your code: ${shown(s.code)}
It gives you ${songs(both(s.songs))} until ${day(s.until)}: ${each(s.songs)}.

Open this link on your phone, and the code is already filled in:
${location.origin}/#code=${s.code}

Your invoice:
${location.origin}${s.invoice}`;

const Told = ({ note }: { note: Note }) => note && <p className={note.good ? "good" : "bad"} role={note.good ? "status" : "alert"}>{note.text}</p>;
const Field = ({ label, tip, children }: { label: string; tip?: string; children: ReactNode }) => <label className="ask"><span>{label}</span>{children}{tip && <small>{tip}</small>}</label>;

function Send({ s }: { s: Sale }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="row start">
      <a className="btn main" href={`https://wa.me/?text=${encodeURIComponent(message(s))}`} target="_blank" rel="noopener">Send on WhatsApp</a>
      <button className="btn" onClick={() => void navigator.clipboard.writeText(message(s)).then(() => (setCopied(true), setTimeout(() => setCopied(false), 2000)), () => {})}>{copied ? "Copied" : "Copy the message"}</button>
      <a className="link" href={s.invoice} target="_blank" rel="noopener">See the invoice</a>
    </div>
  );
}

function Row({ s, again }: { s: Sale; again: () => Promise<void> }) {
  const [sure, setSure] = useState(false), [note, setNote] = useState<Note>(null);
  const stop = async () => {
    const r = await send("/api/shop", { do: "stop", no: s.no });
    if (!r.ok) return setNote({ text: r.data.error ?? "Please try again." });
    await again();
  };
  const state = s.stopped ? `Cancelled on ${day(s.stopped)}` : s.until < Date.now() ? `Ended on ${day(s.until)}` : `${s.used === undefined ? "" : `${s.used} of ${both(s.songs)} songs used, `}until ${day(s.until)}`;
  return (
    <details>
      <summary><b>{s.buyer}</b><span>{rupees(s.price)}, {day(s.at)}</span><small>{state}</small></summary>
      <p>{s.number}. Code {shown(s.code)}. Reference {s.ref}.</p>
      {s.stopped ? <a className="link" href={s.invoice} target="_blank" rel="noopener">See the invoice</a> : <Send s={s} />}
      {!s.stopped && (sure
        ? <div className="row start"><p>The code stops working and the invoice says “cancelled”. Send the money back yourself in your UPI app.</p><button className="btn small" onClick={() => void stop()}>Yes, cancel it</button><button className="btn small ghost" onClick={() => setSure(false)}>Keep it</button></div>
        : <button className="link" onClick={() => setSure(true)}>Cancel this sale</button>)}
      <Told note={note} />
    </details>
  );
}

export function Shop() {
  const [all, set] = useState<All | null>(null), [fresh, setFresh] = useState<Sale | null>(null), [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState<Note>(null), [saved, setSaved] = useState<Note>(null);
  const look = useCallback(async () => {
    const r = await fetch("/api/shop", { cache: "no-store" }).then(async (r) => ({ ok: r.ok, data: await r.json() })).catch(() => null);
    if (r?.ok) set(r.data);
    else setWrong({ text: r?.data.error ?? "There is no connection to the internet right now." });
  }, []);
  useEffect(() => void look(), [look]);
  if (!all) return wrong ? <Told note={wrong} /> : <p>One moment…</p>;
  const { settings: s, sales, minutes } = all;

  const sell = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true), setWrong(null);
    const r = await send<{ sale: Sale }>("/api/shop", { do: "sell", ...Object.fromEntries(new FormData(form)) });
    setBusy(false);
    if (!r.ok) return setWrong({ text: r.data.error ?? "Please try again." });
    form.reset(), setFresh(r.data.sale);
    set({ ...all, sales: [r.data.sale, ...sales], count: all.count + 1 });
  };
  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true), setSaved(null);
    const r = await send<{ settings: Settings }>("/api/shop", { do: "save", ...Object.fromEntries(f), open: f.has("open"), noGst: f.has("noGst") });
    setBusy(false);
    if (!r.ok) return setSaved({ text: r.data.error ?? "Please try again." });
    set({ ...all, settings: r.data.settings }), setSaved({ text: r.data.settings.open ? "Saved. Everybody can buy songs on your website now. Open it in a private window to see what your customers see." : "Saved. The shop is closed: visitors see the price and “Coming soon”, but they cannot buy yet.", good: true });
  };

  return (
    <>
      <section className="card" aria-labelledby="new">
        <h2 id="new">A payment came in</h2>
        {fresh ? (
          <>
            <p>Done. This is the code for <b>{fresh.buyer}</b>:</p>
            <p className="big-code">{shown(fresh.code)}</p>
            <p>The message has the code, a link that fills it in, and invoice {fresh.number}.</p>
            <Send s={fresh} />
            <button className="link" onClick={() => setFresh(null)}>Next payment</button>
          </>
        ) : s.name ? (
          <form className="asks" onSubmit={(e) => void sell(e)}>
            <p>First look into your UPI app: has the money arrived? Do not trust a screenshot, it can be faked.</p>
            <Field label="Name of the customer" tip="It goes on the invoice."><input className="field" name="buyer" autoComplete="off" maxLength={80} required /></Field>
            <div className="two">
              <Field label="Amount in ₹"><input className="field" name="price" inputMode="numeric" autoComplete="off" defaultValue={s.price} key={s.price} required /></Field>
              <Field label="UPI reference number" tip="12 digits. Your UPI app shows it."><input className="field" name="ref" inputMode="numeric" autoComplete="off" maxLength={40} required /></Field>
            </div>
            <button className="btn main" disabled={busy}>{busy ? "One moment…" : "Make the code and the invoice"}</button>
            <Told note={wrong} />
          </form>
        ) : <p>Fill in the settings below first.</p>}
      </section>

      <a className="card row" href="/reports"><b>Reports from visitors</b><span className="small">Songs where the beat was wrong</span></a>

      <section className="card" aria-labelledby="sales">
        <h2 id="sales">Payments</h2>
        {sales.length ? <div className="sales">{sales.map((x) => <Row key={x.no} s={x} again={look} />)}</div> : <p>No payments yet.</p>}
        {all.count > sales.length && <p className="small">These are the last {sales.length} of {all.count}.</p>}
      </section>

      <section className="card" aria-labelledby="set">
        <h2 id="set">Settings</h2>
        <form className="asks" onSubmit={(e) => void save(e)}>
          <div className="four">
            <Field label="Price in ₹"><input className="field" name="price" inputMode="numeric" defaultValue={s.price} required /></Field>
            <Field label="Songs with beats"><input className="field" name="pads" inputMode="numeric" defaultValue={s.songs.pads} required /></Field>
            <Field label="Without voice"><input className="field" name="track" inputMode="numeric" defaultValue={s.songs.track} required /></Field>
            <Field label="Days"><input className="field" name="days" inputMode="numeric" defaultValue={s.days} required /></Field>
          </div>
          <Field label="Your UPI ID" tip="The money goes there. Customers see it."><input className="field" name="upi" defaultValue={s.upi} placeholder="name@bank" autoCapitalize="none" autoComplete="off" spellCheck={false} /></Field>
          <Field label="Your name on the invoice" tip="Best is the name that people see when they pay you by UPI."><input className="field" name="name" defaultValue={s.name} autoComplete="off" /></Field>
          <Field label="Your address on the invoice" tip="You can leave this empty."><textarea className="field" name="address" rows={2} defaultValue={s.address} /></Field>
          <Field label="WhatsApp number" tip="Customers write to you there after they paid. It is visible to everybody."><input className="field" name="phone" type="tel" defaultValue={s.phone && `+${s.phone}`} autoComplete="off" /></Field>
          <Field label="E-mail" tip="Instead of WhatsApp, or as well. It is visible to everybody too."><input className="field" name="mail" type="email" defaultValue={s.mail} autoComplete="off" /></Field>
          <label className="switch"><input type="checkbox" name="noGst" defaultChecked={s.noGst} /><span><b>I am not registered for GST</b><small>The invoice then says that no GST is charged. If you are registered, your invoices need more details than this one has.</small></span></label>
          <label className="switch"><input type="checkbox" name="open" defaultChecked={s.open} /><span><b>Sell songs on the website</b><small>Switch this on only when your site is on Vercel Pro. The free plan of Vercel does not allow selling.</small></span></label>
          <button className="btn main" disabled={busy}>{busy ? "One moment…" : "Save"}</button>
          <Told note={saved} />
        </form>
      </section>
      <p className="small">Computing time in the last 30 days: {minutes.used} of {minutes.all} minutes. A song of five minutes needs about four.</p>
    </>
  );
}
