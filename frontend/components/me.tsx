"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { forgetAll } from "@/lib/ahead.ts";
import { stuck, way } from "@/lib/signin.ts";
import { both, send, songs, type Songs } from "@/lib/talk.ts";
import { Icon, Mark } from "./icons.tsx";

/** `every` belongs to the monthly plan, `days` and `upi` to songs that are paid once by UPI */
export type Offer = { price: string; songs: Songs; every?: string; days?: number; upi?: { id: string; name: string; amount: number; phone: string; mail: string } };
/** left = the songs you can still make, in each tab. account = signed in with Google */
export type Me = { kind: "owner" | "friend" | "home" | "nobody" | "plan" | "free" | "unknown"; left: Songs; google: string | null; plan: Offer | null; soon?: Offer; account?: boolean; songs?: Songs; until?: number; ending?: boolean; code?: boolean };
/** the owner and friends */
export const noLimit = (me: Me | null) => me?.kind === "owner" || me?.kind === "friend";
type Note = { text: string; good?: boolean };
type Shared = { me: Me | null; look: () => Promise<Me | null>; signIn: () => Promise<boolean>; leave: () => Promise<void>; use: (code: string) => Promise<Note>; hello: Note | null };
const Ctx = createContext<Shared>(null!);
export const useMe = () => useContext(Ctx);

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
  const [note, setNote] = useState(""), [ours, setOurs] = useState(false), [hello, setHello] = useState<Note | null>(null);
  const dialog = useRef<HTMLDialogElement>(null), spot = useRef<HTMLDivElement>(null), done = useRef<(ok: boolean) => void>(null), wait = useRef<ReturnType<typeof setTimeout>>(undefined);

  const look = useCallback(async () => {
    try {
      const m = (await (await fetch("/api/me", { cache: "no-store" })).json()) as Me;
      set(m);
      return m;
    } catch {
      set((m) => m ?? { kind: "unknown", left: { pads: 1, track: 1 }, google: null, plan: null }); // the server still checks before it starts a song
      return null;
    }
  }, []);

  /** a code that was bought. It stays on this device */
  const use = useCallback(async (code: string): Promise<Note> => {
    const r = await send("/api/code", { code });
    if (!r.ok) return { text: r.data.error ?? "Please try again." };
    const left = (await look())?.left.pads ?? 0;
    return { text: `Your code works. ${left} ${left === 1 ? "song is" : "songs are"} ready on this device.`, good: true };
  }, [look]);

  // the owner's private link, or the link that came with a code. If the page is open already, the browser does not load it again
  useEffect(() => {
    const read = () => {
      const [, what, key] = location.hash.match(/^#(owner|code)=(.+)$/) ?? [];
      if (!key) return false;
      history.replaceState(null, "", location.pathname);
      if (what === "owner") void send("/api/me", { owner: decodeURIComponent(key) }).then(look);
      else void use(key).then((n) => (setHello(n), n.good ? undefined : look()));
      return true;
    };
    if (!read()) void look();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [look, use]);

  const signIn = useCallback(async () => {
    const id = me?.google;
    if (!id) return true;
    const how = way(window);
    setNote(how === "none" ? stuck(how) : "");
    setOurs(location.pathname === "/us");
    dialog.current?.showModal();
    try {
      await script("https://accounts.google.com/gsi/client");
      const g = (window as unknown as { google: Google }).google.accounts.id;
      g.initialize({
        client_id: id, ux_mode: "popup", use_fedcm_for_button: how === "browser",
        callback: async ({ credential }: { credential: string }) => {
          clearTimeout(wait.current);
          setNote("");
          const r = await send("/api/me", { credential });
          if (!r.ok) return setNote(r.data.error ?? "Please try again.");
          await look();
          done.current?.(true);
          done.current = null;
          dialog.current?.close();
        },
      });
      spot.current!.replaceChildren();
      g.renderButton(spot.current!, { theme: document.documentElement.dataset.theme === "dark" ? "filled_black" : "outline", size: "large", shape: "pill", text: "continue_with", width: 260,
        // Google never says that its window failed, so we say it ourselves after a while
        click_listener: () => { clearTimeout(wait.current); wait.current = setTimeout(() => setNote(stuck(how)), 12_000); },
      });
    } catch {
      setNote("The Google button did not load. Check your connection or your ad blocker.");
    }
    return new Promise<boolean>((r) => (done.current = r));
  }, [me?.google, look]);

  const leave = useCallback(async () => {
    await send("/api/me", { do: "leave" });
    forgetAll();
    (window as unknown as { google?: Google }).google?.accounts.id.disableAutoSelect();
    await look();
  }, [look]);

  return (
    <Ctx value={{ me, look, signIn, leave, use, hello }}>
      {children}
      <dialog ref={dialog} className="card sheet" aria-labelledby="signin-title" onClose={() => (clearTimeout(wait.current), done.current?.(false), (done.current = null))}>
        <button className="round x" aria-label="Close" onClick={() => dialog.current?.close()}><Icon name="close" /></button>
        <h2 id="signin-title">{ours ? "Sign in to the private page" : "Sign in to make your free song"}</h2>
        <p>{ours ? "Use the Google account that may open this page. We use the sign-in only to know that it is you. We don’t keep your name or e-mail." : "Every Google account gets two free songs: one with beats, and one without the voice. We use the sign-in only to count songs. We don’t keep your name or e-mail."}</p>
        <div ref={spot} className="google" />
        {note && <p className="bad" role="alert">{note}</p>}
      </dialog>
    </Ctx>
  );
}

export function Header() {
  const { me, signIn, leave, hello } = useMe(), left = me ? both(me.left) : 0;
  /** the new light spreads over the page from the button, like a sunrise or a sunset */
  const flip = (e: { currentTarget: Element }) => {
    const root = document.documentElement, t = root.dataset.theme === "dark" ? "light" : "dark", change = () => void (root.dataset.theme = localStorage.theme = t);
    if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return change();
    const b = e.currentTarget.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2, far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.classList.add("sunrise");
    const show = document.startViewTransition(change);
    void show.ready.then(() => root.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: 750, easing: "cubic-bezier(.45,0,.2,1)", pseudoElement: "::view-transition-new(root)" })).catch(() => {});
    void show.finished.finally(() => root.classList.remove("sunrise"));
  };
  return (
    <>
    <header className="top wrap">
      <a href="/" className="brand"><Mark /><b>Worship Beats</b></a>
      <div className="top-r">
        {noLimit(me) && <span className={`pill${me!.kind === "owner" ? " hide-s" : ""}`}>No limit</span>}
        {me?.kind === "owner" && <a className="btn small" href="/shop">Your shop</a>}
        {me && !noLimit(me) && me.kind !== "nobody" && me.kind !== "unknown" && (
          <span className="pill">{me.kind === "home" ? "On this computer" : me.kind === "plan" ? `${songs(left)} left` : left ? `${left} free ${left === 1 ? "song" : "songs"} left` : "Free songs used"}</span>
        )}
        {me?.kind === "nobody" && <button className="btn small" onClick={() => void signIn()}>Sign in</button>}
        {me?.account && <button className="link hide-s" onClick={() => void leave()}>Sign out</button>}
        <button className="round" onClick={flip} aria-label="Switch between light and dark"><span className="is-light"><Icon name="moon" /></span><span className="is-dark"><Icon name="sun" /></span></button>
      </div>
    </header>
    {hello && <div className="wrap"><p className={hello.good ? "good" : "bad"} role="status">{hello.text}</p></div>}
    </>
  );
}
