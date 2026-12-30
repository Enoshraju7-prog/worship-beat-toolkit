"use client";
// The private page of the owner and friends: a YouTube link or a file goes in, and the owner's Mac makes the song. No rented server
// is needed. A small program on the Mac, the helper, asks for new songs. When the Mac is asleep, the songs wait for it.
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { byDay } from "@/lib/days.ts";
import { give, save } from "@/lib/give.ts";
import { readPart, type Wrong } from "@/lib/part.ts";
import { Told, fromStore, nap, newAsk, send, toStore, type Made, type Want } from "@/lib/talk.ts";
import { BIGGEST, LONGEST, SHORTEST, SMALL, readTime, showLength, showTime, videoId } from "@/lib/time.ts";
import type { Entry, Now } from "@/lib/us.ts";
import { DotFigure } from "./dots.tsx";
import { noLimit, useMe } from "./me.tsx";
import { Icon } from "./icons.tsx";
import { Pack, fileOf } from "./pack.tsx";
import { Song as Choose, type Chosen } from "./song.tsx";
import { useAwake, useStay } from "./stay.ts";
import { TABS, WANTS } from "./tabs.tsx";
import { stepName } from "./working.tsx";

type Song = Entry & { now?: Now | null };
type News = { songs: Song[]; helper: number | null; cold: boolean };
const GONE = "There is no connection to the internet right now.";
const atWork = (s: Song) => s.state === "working" || s.state === "waiting";
/** the helper says hello about once a minute. Longer without it: the Mac is asleep, or the helper is not running */
const isAwake = (n: News | null) => n?.helper != null && n.helper < 100_000;

async function news(): Promise<News | string> {
  try {
    const r = await fetch("/api/us", { cache: "no-store", signal: AbortSignal.timeout(20_000) }), d = await r.json();
    return r.ok ? (d as News) : (d.error ?? GONE);
  } catch {
    return GONE;
  }
}

/** the finished file of one song */
async function bring(id: string, share?: (v: number) => void): Promise<Made> {
  const { ok, data } = await send<{ file: string }>("/api/us", { do: "open", id });
  const copy = ok ? await fromStore(data.file, share) : null;
  if (!copy?.song.result) throw new Told(data.error ?? "The file did not arrive. Please try again.");
  return { result: copy.song.result, bytes: copy.bytes };
}

export function Us() {
  const { me, signIn } = useMe();
  if (noLimit(me)) return <Room />;
  return (
    <section className="card">
      {!me ? <p>One moment…</p> : me.kind === "nobody"
        ? <><p>This page is private. Sign in with your own Google account.</p><button className="btn main" onClick={() => void signIn()}>Sign in with Google</button></>
        : <p>This page is private, and this account is not on its list. You can make songs on <a href="/">the first page</a>.</p>}
    </section>
  );
}

function Room() {
  const [now, set] = useState<News | null>(null), [bad, setBad] = useState(""), [opened, setOpened] = useState<{ id: string; made: Made } | null>(null);
  const ask = useRef<() => Promise<void>>(async () => {}), last = useRef<News | null>(null);

  // Ask while somebody looks at the page: every few seconds while a song is being made, else three times a minute
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>, wait = 0, over = false;
    ask.current = async () => {
      clearTimeout(timer);
      if (document.visibilityState === "hidden") return;
      const n = await news();
      if (over) return;
      setBad(typeof n === "string" ? n : "");
      if (typeof n !== "string") set((last.current = n));
      clearTimeout(timer);
      wait = typeof n === "string" || n.cold ? Math.min(Math.max(wait, 3) * 2, 120) : n.songs.some(atWork) ? 3 : 20;
      timer = setTimeout(() => void ask.current(), wait * 1000);
    };
    const look = () => void ask.current();
    look();
    document.addEventListener("visibilitychange", look);
    return () => ((over = true), clearTimeout(timer), document.removeEventListener("visibilitychange", look));
  }, []);

  const tell = useCallback(async (what: object) => {
    const { ok, data } = await send("/api/us", what);
    if (!ok) setBad(data.error ?? "Please try again.");
    await ask.current();
    return ok;
  }, []);

  /** another speed, or beat 1 somewhere else: the Mac cuts the pads again */
  const redo = useCallback(async (id: string, speed: number, move: number) => {
    const before = last.current?.songs.find((s) => s.id === id)?.made?.at ?? 0;
    if (!isAwake(last.current)) throw new Told("The Mac is asleep right now. Open it and try again.");
    const { ok, data } = await send("/api/us", { do: "again", id, speed, move });
    if (!ok) throw new Told(data.error);
    for (const until = Date.now() + 5 * 60_000; Date.now() < until; await nap(1500)) {
      await ask.current();
      const s = last.current?.songs.find((s) => s.id === id);
      if (!s) throw new Told("This song is not in the list any more.");
      if (atWork(s)) continue;
      if (s.error) throw new Told(s.error);
      if (s.made && s.made.at > before) return bring(id);
    }
    throw new Told("This takes longer than usual. Look at the list again in a few minutes.");
  }, []);

  const awake = isAwake(now), waits = now?.songs.some((s) => s.state === "waiting");
  const open = (id: string, made: Made) => (window.dispatchEvent(new Event("quiet")), setOpened({ id, made }), window.scrollTo(0, 0));
  return (
    <>
    {opened && <Pack key={opened.id} made={opened.made} change={(made) => setOpened({ ...opened, made })} again={() => setOpened(null)} redo={(speed, move) => redo(opened.id, speed, move)} />}
    <div className="room" hidden={!!opened}>{/* a file is still being sent while somebody looks at another song */}
      <Order tell={tell} />
      <section className="card list" aria-labelledby="list-title">
        <div className="row">
          <div className="sky">{now && <DotFigure name={awake ? "sun" : "moon"} />}<h2 id="list-title">Our songs</h2></div>
          {now && <span className={`pill mac${awake ? " on" : ""}`}><i />{awake ? "The Mac is awake" : "The Mac is asleep"}</span>}
        </div>
        {now && !awake && <p className={waits ? "bad" : "small"} role="status">{now.helper === null ? "The helper is not set up yet. On the Mac, double-click Helper.command once." : "You can still add songs. They wait here and start by themselves as soon as the Mac is on and has internet."}{waits && <> In a hurry? <a href="/">The first page</a> makes a song from a file without the Mac.</>}</p>}
        {bad && <p className="bad" role="alert">{bad}</p>}
        {!now ? !bad && <p>One moment…</p> : now.songs.length ? <Days songs={now.songs} row={(s) => <Row key={s.id} s={s} awake={awake} tell={tell} open={(made) => open(s.id, made)} />} /> : <div className="empty"><DotFigure name="note" /><p>Nothing here yet.<br />Your first song will appear here.</p></div>}
      </section>
    </div>
    </>
  );
}

const NONE: Chosen = { file: null, part: { from: "0:00", to: "" }, name: "", link: "" };
const plain = (file: File) => file.name.replace(/\.\w{1,5}$/, "");

/** the form. The link or the file stays after sending, because a video often has more than one song */
function Order({ tell }: { tell: (what: object) => Promise<boolean> }) {
  const [song, setSong] = useState(NONE), [want, setWant] = useState<Want>("pads"), [trouble, setTrouble] = useState<Partial<Wrong> | null>(null), [sent, setSent] = useState(false);
  /** text = what the page is doing right now. share = null: nobody knows how long it takes */
  const [doing, setDoing] = useState<{ text: string; share: number | null } | null>(null), word = useRef(newAsk()), halt = useRef(new AbortController());
  const { file, part, name, link } = song, chosen = !!file || (link !== null && !!videoId(link)), long = (readTime(part.to) ?? 0) - (readTime(part.from) ?? 0);
  useStay(!!file && !!doing);
  useAwake(!!file && !!doing);

  /** only the sound of the chosen part goes into the private store. There it waits for the Mac */
  const bringFile = async (file: File, start: number, end: number, signal: AbortSignal) => {
    if (file.size > BIGGEST << 20) throw new Told(`This file is bigger than ${BIGGEST} MB. Use the audio of the song instead, for example an MP3.`);
    const say = (text: string) => (share: number) => signal.aborted || setDoing({ text, share });
    const piece = file.size > SMALL << 20 ? await (await import("@/lib/only-sound.ts")).onlySound(file, start, end, say("Taking the sound out of your file"), signal) : null, sound = piece?.file ?? file;
    const { ok, data } = await send<{ put: string }>("/api/us", { do: "file", ask: word.current, size: sound.size });
    if (!ok) throw new Told(data.error);
    if (!(await toStore(data.put, sound, (n) => say("Sending your song. Stay on this page")(n / sound.size), signal))) throw new Told("Your song did not get through. Please try again with a better connection.");
    return { file: true, skip: piece?.skip ?? 0 };
  };

  const go = async (e: FormEvent) => {
    e.preventDefault();
    const times = readPart(part.from, part.to), { signal } = (halt.current = new AbortController());
    setSent(false), setTrouble(null);
    if (!chosen) return setTrouble({ text: link !== null ? "Paste a YouTube link first." : "Choose the song first." });
    if ("text" in times) return setTrouble(times), document.getElementById(times.field)?.focus();
    window.dispatchEvent(new Event("quiet"));
    setDoing({ text: "Sending", share: null });
    try {
      const from = file ? await bringFile(file, times.start, times.end, signal) : { link };
      if (!signal.aborted && (await tell({ do: "add", ask: word.current, ...from, ...times, name: name.trim() || (file ? plain(file) : ""), want }))) {
        word.current = newAsk();
        setSong({ ...song, part: { from: part.to, to: "" }, name: "" }), setSent(true); // the next song often begins where this one ended
      }
    } catch (e) {
      if (!(e instanceof Told)) console.error(e);
      if (!signal.aborted) setTrouble({ text: e instanceof Told && e.message ? e.message : "Something went wrong. Please try again." });
    }
    setDoing(null);
  };

  return (
    <section className="card form">
      <form onSubmit={(e) => void go(e)} noValidate>
        <Choose song={song} set={(news) => (setSong((s) => ({ ...s, ...news })), setSent(false), setTrouble(null))} bad={trouble?.field} links />
        {chosen && (
          <>
            <div className="step">
              <span className="n">3</span>
              <div>
                <h3><label htmlFor="name">Name the song</label></h3>
                <input id="name" className="field wide" maxLength={60} autoComplete="off" placeholder={file ? plain(file) : "The title of the video"} value={name} onChange={(e) => setSong({ ...song, name: e.target.value })} />
              </div>
            </div>
            <div className="step">
              <span className="n">4</span>
              <div>
                <h3 id="want">What do you want?</h3>
                <div className="seg wide" role="group" aria-labelledby="want">{TABS.map((w) => <button key={w} type="button" aria-pressed={w === want} onClick={() => (setWant(w), setSent(false))}>{WANTS[w].title}</button>)}</div>
              </div>
            </div>
          </>
        )}
        {trouble?.text && <p className="bad" role="alert">{trouble.text}</p>}
        {sent && <p className="good" role="status">It is in the list below. For the next song from this {file ? "file" : "video"}, only write the new times.</p>}
        {doing ? (
          <div className="doing" role="status">
            <p className="row"><span>{doing.text}</span>{doing.share !== null && <b>{Math.round(doing.share * 100)}%</b>}</p>
            <i className={`bar${doing.share === null ? " wander" : ""}`}><u style={doing.share === null ? undefined : { width: `${doing.share * 100}%` }} /></i>
            {file && <button type="button" className="link quiet" onClick={() => (halt.current.abort(), setDoing(null))}>Cancel</button>}
          </div>
        ) : <button className="btn main big" disabled={!chosen}>{WANTS[want].make}{chosen && long >= SHORTEST && long <= LONGEST && <small>{showLength(long)}</small>}</button>}
      </form>
    </section>
  );
}

/** the songs day by day. First only the newest ones; the others are one tap away */
function Days({ songs, row }: { songs: Song[]; row: (s: Song) => ReactNode }) {
  const [all, setAll] = useState(false), { days, hidden } = byDay(songs, all), more = hidden || (all && byDay(songs, false).hidden);
  return (
    <>
      {days.map(({ day, songs }) => <section key={day} className="day" aria-label={day}><h3>{day}</h3><ul className="songs">{songs.map(row)}</ul></section>)}
      {!!more && <button type="button" className="btn small all" aria-expanded={all} onClick={() => setAll(!all)}>{all ? "Show only the newest" : `Show all ${songs.length} songs`}</button>}
    </>
  );
}

function Row({ s, awake, tell, open }: { s: Song; awake: boolean; tell: (what: object) => Promise<boolean>; open: (m: Made) => void }) {
  /** null = it is not being opened, else how much of the file is here */
  const [here, setHere] = useState<number | null>(null), [bad, setBad] = useState(""), [sure, setSure] = useState(false);
  const share = s.now?.share ?? 0, moves = share > 0 && share < 1;
  const show = async () => {
    setHere(0), setBad("");
    try {
      open(await bring(s.id, setHere));
    } catch (e) {
      setBad((e as Error).message);
    }
    setHere(null);
  };
  /** the finished file goes into the share menu. It stays here, so a second time is quick. "tap" = the device wants one more tap */
  const [gives, setGives] = useState<number | "tap" | null>(null), [said, setSaid] = useState(""), ready = useRef<{ at: number; file: File } | null>(null);
  const pass = async (again = false) => {
    setBad(""), setSaid("");
    try {
      if (ready.current?.at !== s.made?.at || !ready.current) setGives(0), (ready.current = { at: s.made?.at ?? 0, file: fileOf(await bring(s.id, setGives)) });
      const { file } = ready.current, done = await give(file, again);
      if (done === "tap") return setGives("tap");
      if (done === "none") save(file), setSaid(matchMedia("(pointer: fine)").matches ? "This browser cannot send the file by itself. It is in your Downloads now: drag it into WhatsApp, a mail or AirDrop." : "This browser cannot send the file by itself. It is saved on your phone now: attach it in WhatsApp or a mail.");
    } catch (e) {
      setBad((e as Error).message);
    }
    setGives(null);
  };
  return (
    <li>
      <div className="row">
        <DotFigure key={s.state} name={s.want === "pads" ? "pads" : "note"} rest={s.state !== "working"} />
        <div className="what">
          <b className="cut">{s.made?.name || s.name || s.now?.title || (s.video ? "A song from YouTube" : "A song from a file")}</b>
          <span className="small">{WANTS[s.want].title}, {s.video ? <a href={`https://youtu.be/${s.video}?t=${Math.floor(s.start)}`} target="_blank" rel="noreferrer">{showTime(s.start)} to {showTime(s.end)}</a> : `${showTime(s.start)} to ${showTime(s.end)}`}, {new Date(s.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</span>
        </div>
        {s.state === "ready" && <button type="button" className="btn small main" disabled={here !== null} onClick={() => void show()}>{here === null ? "Open" : here ? `${Math.round(here * 100)}%` : "Opening…"}</button>}
        {s.state === "failed" && <button type="button" className="btn small" onClick={() => void tell({ do: "again", id: s.id })}>Try again</button>}
      </div>
      {s.state === "waiting" && <p className="small">{awake ? "The Mac starts it in a moment." : "It waits for the Mac."}</p>}
      {s.state === "working" && (
        <div className="doing" role="status">
          <p className="row"><span>{stepName(s.want, s.now?.step ?? "", !s.video)}</span>{moves && <b>{Math.round(share * 100)}%</b>}</p>
          <i className={`bar${moves ? "" : " wander"}`}><u style={moves ? { width: `${share * 100}%` } : undefined} /></i>
        </div>
      )}
      {s.error && <p className="bad">{s.error}</p>}
      {bad && <p className="bad" role="alert">{bad}</p>}
      {sure ? <div className="row start"><button type="button" className="btn tiny" onClick={() => void tell({ do: "drop", id: s.id })}>Yes, delete it</button><button type="button" className="btn tiny ghost" onClick={() => setSure(false)}>Keep it</button></div>
        : (
          <div className="row start acts">
            {s.state === "ready" && (gives === "tap" ? <button type="button" className="btn tiny main" onClick={() => void pass(true)}><Icon name="share" size={14} />Ready. Send it</button>
              : <button type="button" className="link quiet share" disabled={gives !== null} onClick={() => void pass()}><Icon name="share" size={15} />{gives === null ? "Share" : gives ? `${Math.round(gives * 100)}%` : "Getting it…"}<span className="off"> {s.name}</span></button>)}
            <button type="button" className="link quiet" onClick={() => setSure(true)}>{atWork(s) ? "Cancel" : "Delete"}<span className="off"> {s.name}</span></button>
          </div>
        )}
      {said && <p className="small" role="status">{said}</p>}
    </li>
  );
}
