"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Icon, Mark } from "./icons.tsx";

/** `every` belongs to the monthly plan, `days` and `upi` to songs that are paid once by UPI */
export type Offer = { price: string; songs: number; every?: string; days?: number; upi?: { id: string; name: string; amount: number; phone: string; mail: string } };
export type Me = { kind: "owner" | "home" | "nobody" | "plan" | "free" | "unknown"; left: number; google: string | null; plan: Offer | null; songs?: number; until?: number; ending?: boolean; code?: boolean };
type Note = { text: string; good?: boolean };
type Shared = { me: Me | null; look: () => Promise<Me | null>; signIn: () => Promise<boolean>; leave: () => Promise<void>; use: (code: string) => Promise<Note>; hello: Note | null };
const Ctx = createContext<Shared>(null!);
export const useMe = () => useContext(Ctx);

export async function send<T = Record<string, unknown>>(path: string, body: object): Promise<{ ok: boolean; status: number; data: T & { error?: string; plan?: boolean; signin?: boolean } }> {
  try {
    const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return { ok: r.ok, status: r.status, data: await r.json() };
  } catch {
    return { ok: false, status: 0, data: { error: "There is no connection to the internet right now." } as T & { error: string } };
  }
}

export const script = (src: string) =>
  new Promise<void>((done, no) => {
    const old = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
    if (old?.dataset.ready) return done();
    const s = old ?? Object.assign(document.createElement("script"), { src, async: true });
    s.addEventListener("load", () => ((s.dataset.ready = "1"), done()));
    s.addEventListener("error", () => (s.remove(), no(new Error("blocked"))));
    if (!old) document.head.append(s);
  });

type Google = { accounts: { id: { initialize(o: object): void; renderButton(el: HTMLElement, o: object): void; disableAutoSelect(): void } } };

export function MeProvider({ children }: { children: ReactNode }) {
  const [me, set] = useState<Me | null>(null);
  const [note, setNote] = useState(""), [hello, setHello] = useState<Note | null>(null);
  const dialog = useRef<HTMLDialogElement>(null), spot = useRef<HTMLDivElement>(null), done = useRef<(ok: boolean) => void>(null);

  const look = useCallback(async () => {
    try {
      const m = (await (await fetch("/api/me", { cache: "no-store" })).json()) as Me;
      set(m);
      return m;
    } catch {
      return null;
    }
  }, []);

  /** a code that was bought. It stays on this device */
  const use = useCallback(async (code: string): Promise<Note> => {
    const r = await send("/api/code", { code });
    if (!r.ok) return { text: r.data.error ?? "Please try again." };
    const left = (await look())?.left ?? 0;
    return { text: `Your code works. ${left} ${left === 1 ? "song is" : "songs are"} ready on this device.`, good: true };
  }, [look]);

  // the owner's private link, or the link that came with a code
  useEffect(() => {
    const [, what, key] = location.hash.match(/^#(owner|code)=(.+)$/) ?? [];
    if (!key) return void look();
    history.replaceState(null, "", location.pathname);
    if (what === "owner") void send("/api/me", { owner: decodeURIComponent(key) }).then(look);
    else void use(key).then((n) => (setHello(n), n.good ? undefined : look()));
  }, [look, use]);

  const signIn = useCallback(async () => {
    const id = me?.google;
    if (!id) return true;
    setNote("");
    dialog.current?.showModal();
    try {
      await script("https://accounts.google.com/gsi/client");
      const g = (window as unknown as { google: Google }).google.accounts.id;
      g.initialize({
        client_id: id, ux_mode: "popup",
        callback: async ({ credential }: { credential: string }) => {
          const r = await send("/api/me", { credential });
          if (!r.ok) return setNote(r.data.error ?? "Please try again.");
          await look();
          done.current?.(true);
          done.current = null;
          dialog.current?.close();
        },
      });
      spot.current!.replaceChildren();
      g.renderButton(spot.current!, { theme: document.documentElement.dataset.theme === "dark" ? "filled_black" : "outline", size: "large", shape: "pill", text: "continue_with", width: 260 });
    } catch {
      setNote("The Google button did not load. Check your connection or your ad blocker.");
    }
    return new Promise<boolean>((r) => (done.current = r));
  }, [me?.google, look]);

  const leave = useCallback(async () => {
    await send("/api/me", { do: "leave" });
    (window as unknown as { google?: Google }).google?.accounts.id.disableAutoSelect();
    await look();
  }, [look]);

  return (
    <Ctx value={{ me, look, signIn, leave, use, hello }}>
      {children}
      <dialog ref={dialog} className="card sheet" aria-labelledby="signin-title" onClose={() => (done.current?.(false), (done.current = null))}>
        <button className="round x" aria-label="Close" onClick={() => dialog.current?.close()}><Icon name="close" /></button>
        <h2 id="signin-title">Sign in to make your free song</h2>
        <p>Every Google account gets one song free. We use the sign-in only to count songs. We don’t keep your name or e-mail.</p>
        <div ref={spot} className="google" />
        {note && <p className="bad" role="alert">{note}</p>}
      </dialog>
    </Ctx>
  );
}

const count = (n: number) => `${n} ${n === 1 ? "song" : "songs"} left`;

export function Header() {
  const { me, signIn, leave, hello } = useMe();
  const flip = () => {
    const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = localStorage.theme = t;
  };
  return (
    <>
    <header className="top wrap">
      <a href="/" className="brand"><Mark /><b>Worship Beats</b></a>
      <div className="top-r">
        {me?.kind === "owner" && <a className="btn small" href="/shop">Your shop</a>}
        {me && me.kind !== "owner" && me.kind !== "nobody" && me.kind !== "unknown" && (
          <span className="pill">{me.kind === "home" ? "On this computer" : me.kind === "plan" ? count(me.left) : me.left ? "1 free song" : "Free song used"}</span>
        )}
        {me?.kind === "nobody" && <button className="btn small" onClick={() => void signIn()}>Sign in</button>}
        {me && me.google && ((me.kind === "plan" && !me.code) || me.kind === "free") && <button className="link hide-s" onClick={() => void leave()}>Sign out</button>}
        <button className="round" onClick={flip} aria-label="Switch between light and dark"><span className="is-light"><Icon name="moon" /></span><span className="is-dark"><Icon name="sun" /></span></button>
      </div>
    </header>
    {hello && <div className="wrap"><p className={hello.good ? "good" : "bad"} role="status">{hello.text}</p></div>}
    </>
  );
}
