"use client";
import { useState } from "react";
import { send } from "@/lib/talk.ts";
import { noLimit, script, useMe } from "./me.tsx";
import { Upi } from "./upi.tsx";

type Checkout = new (o: object) => { open(): void; on(e: string, f: () => void): void };

export function Plan() {
  const { me } = useMe();
  if (!me || me.kind === "home" || noLimit(me)) return null;
  return (
    <section className="block" id="plan" aria-labelledby="plan-title">
      <h2 id="plan-title">What it costs</h2>
      <div className="plans">
        <div className="card offer">
          <h3>Free</h3>
          <p className="price">₹0<small> for 2 songs</small></p>
          <p>One with beats, and one without the voice. It can be the same song.</p>
          <p className="small">Up to 15 minutes each. Corrections are included.</p>
        </div>
        <div className="card offer more">{me.code || me.plan?.upi ? <Songs /> : <Monthly />}</div>
      </div>
    </section>
  );
}

/** the same number for both kinds of songs. People asked whether they pay twice */
const total = (songs: number) => `${songs} songs in total. For each one you choose: beats or without voice.${songs === 8 ? " For example, 5 with beats and 3 without voice." : ""}`;

/** a number of songs, paid once by UPI. The customer gets a code */
function Songs() {
  const { me } = useMe(), [open, setOpen] = useState<"" | "buy" | "code">("");
  const { plan, left, songs, until, code } = me!;
  return (
    <>
      <h3>{code ? "Your songs" : "More songs"}</h3>
      {code ? <p className="price">{left.pads}<small> of {songs} songs left</small></p> : <p className="price">{plan!.price}<small> for {plan!.songs} songs</small></p>}
      <p>{code ? `Use them until ${new Date(until!).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Asia/Kolkata" })}, on all your devices.` : total(plan!.songs)}</p>
      {!code && <p className="small">You pay once by UPI and get an invoice. Use them within {plan!.days} days, on all your devices.</p>}
      <div className="row start">
        {plan?.upi && <button className={code && left.pads ? "btn" : "btn main"} onClick={() => setOpen("buy")}>Get {plan.songs} {code ? "more songs" : "songs"}</button>}
        <button className="link" onClick={() => setOpen("code")}>I have {code ? "another" : "a"} code</button>
      </div>
      {open && <Upi plan={open === "buy" ? plan : null} close={() => setOpen("")} />}
    </>
  );
}

/** the monthly plan of a payment service. The owner has to set its keys first */
function Monthly() {
  const { me: visitor, look, signIn } = useMe(), me = visitor!;
  const [busy, setBusy] = useState(false), [note, setNote] = useState<{ text: string; good?: boolean } | null>(null), [sure, setSure] = useState(false);
  const { plan, soon } = me, mine = me.kind === "plan";
  const day = me.until ? new Date(me.until).toLocaleDateString("en-GB", { day: "numeric", month: "long" }) : "";

  const buy = async () => {
    setNote(null);
    if (me.kind === "nobody" && !(await signIn())) return;
    setBusy(true);
    try {
      const r = await send<{ subscription: string; key: string }>("/api/plan", { do: "buy" });
      if (!r.ok) return setNote({ text: r.data.error ?? "Please try again." });
      await script("https://checkout.razorpay.com/v1/checkout.js");
      const Razorpay = (window as unknown as { Razorpay: Checkout }).Razorpay;
      new Razorpay({
        key: r.data.key, subscription_id: r.data.subscription, name: "Worship Beats", description: `${plan!.songs} songs a ${plan!.every}`, theme: { color: "#2f4fd8" },
        handler: async () => {
          setNote({ text: "Payment received. One moment…", good: true });
          for (let i = 0; i < 15; i++) {
            if ((await look())?.kind === "plan") return setNote({ text: "The plan is active. Thank you!", good: true });
            await new Promise((ok) => setTimeout(ok, 2000));
          }
          setNote({ text: "The payment is still being confirmed. Reload this page in a few minutes." });
        },
      }).open();
    } catch {
      setNote({ text: "The payment window did not open. Check your connection or your ad blocker." });
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    setBusy(true);
    const r = await send("/api/plan", { do: "cancel" });
    setNote(r.ok ? { text: `Cancelled. You can use your songs until ${day}.`, good: true } : { text: r.data.error ?? "Please try again." });
    setSure(false), setBusy(false);
    void look();
  };

  return (
    <>
      <h3>{soon ? "More songs" : "Plan"}</h3>
      {plan ? <p className="price">{plan.price}<small> a {plan.every}</small></p> : <p className="price">{soon ? <>{soon.price}<small> for {soon.songs} songs</small></> : "Coming soon"}</p>}
      <p>{mine ? `${me.left.pads} of ${me.songs} songs left. ${me.ending ? `The plan ends on ${day}.` : `New songs on ${day}.`}` : plan ? `${plan.songs} songs every ${plan.every}. You can cancel at any time.` : soon ? total(soon.songs) : "For people who need new songs every week."}</p>
      {soon && <p className="small">Coming soon. You pay once and use them within {soon.days} days.</p>}
      {plan && !mine && <button className="btn main" disabled={busy} onClick={() => void buy()}>Get the plan</button>}
      {mine && !me.ending && (sure
        ? <div className="row"><button className="btn small" disabled={busy} onClick={() => void cancel()}>Yes, cancel it</button><button className="btn small ghost" onClick={() => setSure(false)}>Keep it</button></div>
        : <button className="link" onClick={() => setSure(true)}>Cancel the plan</button>)}
      {mine && me.ending && plan && <button className="btn" disabled={busy} onClick={() => void buy()}>Start it again</button>}
      {note && <p className={note.good ? "good" : "bad"} role="status">{note.text}</p>}
    </>
  );
}
