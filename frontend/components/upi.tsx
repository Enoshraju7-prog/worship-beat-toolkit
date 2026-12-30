"use client";
// Paying by UPI: the money goes straight to the owner, no payment service is in between. The owner sees it, then sends a code back.
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Icon } from "./icons.tsx";
import { both, each, songs } from "@/lib/talk.ts";
import { useMe, type Offer } from "./me.tsx";

/** without `plan` it only asks for a code */
export function Upi({ plan, close }: { plan: Offer | null; close: () => void }) {
  const { use } = useMe(), dialog = useRef<HTMLDialogElement>(null);
  const [qr, setQr] = useState(""), [copied, setCopied] = useState(false), [busy, setBusy] = useState(false), [note, setNote] = useState<{ text: string; good?: boolean } | null>(null);
  const to = plan?.upi, link = to ? `upi://pay?pa=${to.id}&pn=${encodeURIComponent(to.name)}&am=${to.amount.toFixed(2)}&cu=INR&tn=${encodeURIComponent("Worship Beats")}` : "";
  const text = plan ? encodeURIComponent(`Hello! I paid ${plan.price} for ${songs(both(plan.songs))} on Worship Beats.\nMy name for the invoice: \nUPI reference number: `) : "";

  useEffect(() => dialog.current?.showModal(), []);
  useEffect(() => void (link && import("uqr").then(({ renderSVG }) => setQr(renderSVG(link, { border: 2 })))), [link]);

  const enter = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const code = String(new FormData(e.currentTarget).get("code"));
    setBusy(true), setNote(null);
    setNote(await use(code)), setBusy(false);
  };
  const copy = () => void navigator.clipboard.writeText(to!.id).then(() => (setCopied(true), setTimeout(() => setCopied(false), 2000)), () => {});

  const form = note?.good ? <p className="good" role="status">{note.text}</p> : (
    <form className="enter" onSubmit={(e) => void enter(e)}>
      <input className="field code" name="code" aria-label="Your code" placeholder="7K3F9-QWDRT" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={20} required />
      <button className="btn main" disabled={busy}>{busy ? "One moment…" : "Use the code"}</button>
      {note && <p className="bad" role="alert">{note.text}</p>}
    </form>
  );
  return (
    <dialog ref={dialog} className="card sheet" aria-labelledby="upi-title" onClose={close}>
      <button className="round x" aria-label="Close" onClick={() => dialog.current?.close()}><Icon name="close" /></button>
      <h2 id="upi-title">{plan ? `${songs(both(plan.songs))} for ${plan.price}` : "Use your code"}</h2>
      {plan && <p>{each(plan.songs)}.</p>}
      {!plan ? form : (
        <ol className="pay">
          <li>
            <h3>Pay {plan.price} with your UPI app</h3>
            <a className="btn main touch" href={link}>Open my UPI app</a>
            <div className="qr" role="img" aria-label="QR code for the payment" dangerouslySetInnerHTML={{ __html: qr }} />
            <p className="id">Or pay to the UPI ID <b>{to!.id}</b> <button className="btn tiny" onClick={copy}>{copied ? "Copied" : "Copy"}</button></p>
          </li>
          <li>
            <h3>Tell us about it</h3>
            <p>Send us your name and the UPI reference number. It has 12 digits.</p>
            <div className="row start">
              {to!.phone && <a className="btn" href={`https://wa.me/${to!.phone}?text=${text}`} target="_blank" rel="noopener">Write on WhatsApp</a>}
              {to!.mail && <a className={to!.phone ? "link" : "btn"} href={`mailto:${to!.mail}?subject=${encodeURIComponent("Worship Beats")}&body=${text}`}>Write an e-mail</a>}
            </div>
          </li>
          <li>
            <h3>Type the code you get back</h3>
            <p>We check every payment by hand, so this can take a few hours. Your invoice comes with the code.</p>
            {form}
          </li>
        </ol>
      )}
    </dialog>
  );
}
