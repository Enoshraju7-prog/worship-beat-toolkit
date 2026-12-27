"use client";
import { useState } from "react";
import { script, send, useMe } from "./me.tsx";

type Checkout = new (o: object) => { open(): void; on(e: string, f: () => void): void };

export function Plan() {
  const { me, look, signIn } = useMe();
  const [busy, setBusy] = useState(false), [note, setNote] = useState<{ text: string; good?: boolean } | null>(null), [sure, setSure] = useState(false);
  if (!me || me.kind === "home" || me.kind === "owner") return null;
  const { plan } = me, mine = me.kind === "plan";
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
    <section className="block" id="plan" aria-labelledby="plan-title">
      <h2 id="plan-title">One song is free</h2>
      <div className="plans">
        <div className="card offer">
          <h3>Free</h3>
          <p className="price">1 song</p>
          <p>The whole song, up to 12 minutes, with all its beats and fillers. Corrections are included.</p>
        </div>
        <div className="card offer more">
          <h3>Plan</h3>
          {plan ? <p className="price">{plan.price}<small> a {plan.every}</small></p> : <p className="price">Coming soon</p>}
          <p>{mine ? `${me.left} of ${me.songs} songs left. ${me.ending ? `The plan ends on ${day}.` : `New songs on ${day}.`}` : plan ? `${plan.songs} songs every ${plan.every}. You can cancel at any time.` : "For people who need new songs every week. You will pay monthly and can cancel at any time."}</p>
          {plan && !mine && <button className="btn main" disabled={busy} onClick={() => void buy()}>Get the plan</button>}
          {mine && !me.ending && (sure
            ? <div className="row"><button className="btn small" disabled={busy} onClick={() => void cancel()}>Yes, cancel it</button><button className="btn small ghost" onClick={() => setSure(false)}>Keep it</button></div>
            : <button className="link" onClick={() => setSure(true)}>Cancel the plan</button>)}
          {mine && me.ending && plan && <button className="btn" disabled={busy} onClick={() => void buy()}>Start it again</button>}
          {note && <p className={note.good ? "good" : "bad"} role="status">{note.text}</p>}
        </div>
      </div>
    </section>
  );
}
