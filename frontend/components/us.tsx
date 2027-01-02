"use client";
// The private page of the owner and friends: a YouTube link or a file goes in, and the owner's Mac makes the song. No rented server
// is needed. A small program on the Mac, the helper, asks for new songs. When the Mac is asleep, the songs wait for it.
// The finished songs come to this device by themselves (lib/ahead.ts), so they open at once and can be sent at once.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { ahead, fetchNow, forgetAll, later, percent, watch, type Way } from "@/lib/ahead.ts";
import { byDay, clock } from "@/lib/days.ts";
import { keepList, lastList } from "@/lib/device.ts";
import { give, save } from "@/lib/give.ts";
import { macNow } from "@/lib/mac.ts";
import { fullName } from "@/lib/name.ts";
import { partLength, readPart, showPart, type Wrong } from "@/lib/part.ts";
import { reportOurs } from "@/lib/report.ts";
import { Told, nap, newAsk, send, toStore, type Want } from "@/lib/talk.ts";
import { BIGGEST, LONGEST_US, SHORTEST, SMALL, showTime, videoId } from "@/lib/time.ts";
import type { Entry, Now } from "@/lib/us.ts";
import { number, outdated, versions, type Version } from "@/lib/versions.ts";
import { DotFigure } from "./dots.tsx";
import { noLimit, useMe } from "./me.tsx";
import { Icon } from "./icons.tsx";
import { OnWay, Pack, fileOf } from "./pack.tsx";
import { Report } from "./report.tsx";
import { Glass, Sign, done } from "./sign.tsx";
import { Song as Choose, type Chosen } from "./song.tsx";
import { useAwake, useStay } from "./stay.ts";
import { TABS, WANTS } from "./tabs.tsx";
import { Versions } from "./version.tsx";
import { stepName } from "./working.tsx";

type Song = Entry & { now?: Now | null };
type Opened = { song: Song; way: Way };
type News = { songs: Song[]; helper: number | null; cold: boolean };
const GONE = "There is no connection to the internet right now.";
const atWork = (s: Song) => s.state === "working" || s.state === "waiting";
const macOf = (n: News) => macNow(n.helper, n.songs.some((s) => s.made));

async function news(): Promise<News | string> {
  try {
    const r = await fetch("/api/us", { cache: "no-store", signal: AbortSignal.timeout(20_000) }), d = await r.json();
    return r.ok ? (d as News) : (d.error ?? GONE);
  } catch {
    return GONE;
  }
}

export function Us() {
  /** old = the list that was here the last time. With it the page does not have to wait for any answer */
  const { me, signIn } = useMe(), [old, setOld] = useState<Song[] | null>(null), unknown = !me || me.kind === "unknown";
  useEffect(() => setOld(lastList<Song>()), []);
  useEffect(() => { if (!unknown && !noLimit(me)) forgetAll(), setOld(null); }, [me, unknown]);
  if (noLimit(me) || (unknown && old)) return <Room old={old} />;
  return (
    <section className="card">
      {!me ? <p>One moment…</p> : unknown ? <p className="bad" role="alert">{GONE}</p> : me.kind === "nobody"
        ? <><p>This page is private. Sign in with your own Google account.</p><button className="btn main" onClick={() => void signIn()}>Sign in with Google</button></>
        : <p>This page is private, and this account is not on its list. You can make songs on <a href="/">the first page</a>.</p>}
    </section>
  );
}

function Room({ old }: { old: Song[] | null }) {
  const [now, set] = useState<News | null>(null), [bad, setBad] = useState(""), [opened, setOpened] = useState<Opened | null>(null);
  const ask = useRef<() => Promise<void>>(async () => {}), last = useRef<News | null>(null), place = useRef<number | null>(null);

  // Ask while somebody looks at the page: every few seconds while a song is being made, else three times a minute
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>, wait = 0, over = false;
    ask.current = async () => {
      clearTimeout(timer);
      if (document.visibilityState === "hidden") return;
      const n = await news();
      if (over) return;
      setBad(typeof n === "string" ? n : "");
      if (typeof n !== "string") {
        set((last.current = n));
        keepList(n.songs.filter((s) => s.made));
        void ahead(n.songs);
      }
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
    if (last.current && ["asleep", "new"].includes(macOf(last.current).is)) throw new Told("The Mac is asleep right now. Open it and try again.");
    const { ok, data } = await send("/api/us", { do: "again", id, speed, move });
    if (!ok) throw new Told(data.error);
    for (const until = Date.now() + 5 * 60_000; Date.now() < until; await nap(1500)) {
      await ask.current();
      const s = last.current?.songs.find((s) => s.id === id);
      if (!s) throw new Told("This song is not in the list any more.");
      if (atWork(s)) continue;
      if (s.error) throw new Told(s.error);
      if (!(s.made && s.made.at > before)) continue;
      const way = fetchNow(s);
      await way.file(false);
      return setOpened((o) => (o?.song.id === id ? { song: s, way } : o)); // unless somebody has gone back to the list
    }
    throw new Told("This takes longer than usual. Look at the list again in a few minutes.");
  }, []);

  /** The page shows a change at once, in the list and on the card. The answer of the server comes a moment later */
  const show = (id: string, how: (s: Song) => Song) => {
    const turn = (s: Song) => (s.id === id ? how(s) : s);
    set((n) => n && { ...n, songs: n.songs.map(turn) });
    setOpened((o) => o && { ...o, song: turn(o.song) });
  };
  const rename = async (song: Song, name: string) => {
    show(song.id, (s) => ({ ...s, name, renamed: true, made: s.made && { ...s.made, name: fullName(name, s.want, s.made.bpm) } }));
    const { ok, data } = await send("/api/us", { do: "rename", id: song.id, name });
    if (!ok) setOpened((o) => o && { ...o, song });
    await ask.current();
    if (!ok) throw new Told(data.error);
  };
  /** another version is the song from now on, for everybody here */
  const choose = async ({ song, way }: Opened, v: Version) => {
    const next = { ...song, made: v, others: versions(song).filter((o) => o !== v) };
    window.dispatchEvent(new Event("quiet"));
    later(way), show(song.id, () => next), setOpened({ song: next, way: fetchNow(next) });
    await tell({ do: "choose", id: song.id, version: number(v) });
  };

  const mac = now && macOf(now), awake = mac?.is === "awake", waits = now?.songs.some((s) => s.state === "waiting"), songs = now?.songs ?? old;
  const open = (song: Song) => {
    window.dispatchEvent(new Event("quiet"));
    place.current ??= window.scrollY;
    setOpened({ song, way: fetchNow(song) });
    window.scrollTo(0, 0);
  };
  const close = () => (opened && later(opened.way), setOpened(null));
  useLayoutEffect(() => { // back at the same place in the list
    if (!opened && place.current !== null) window.scrollTo(0, place.current), (place.current = null);
  }, [opened]);
  return (
    <>
    <Glass />
    {opened && <Finished key={opened.song.id} {...opened} now={songs?.find((s) => s.id === opened.song.id) ?? opened.song} all={songs ?? []} close={close} again={() => open(opened.song)} redo={(speed, move) => redo(opened.song.id, speed, move)}
      rename={(name) => rename(opened.song, name)} choose={(song, v) => void choose({ song, way: opened.way }, v)} renew={() => void tell({ do: "again", id: opened.song.id })} />}
    <div className="room" hidden={!!opened}>{/* a file is still being sent while somebody looks at another song */}
      <Order tell={tell} />
      <section className="card list" aria-labelledby="list-title">
        <div className="row">
          <div className="sky">{mac && <DotFigure name={mac.is === "asleep" ? "moon" : "sun"} />}<h2 id="list-title">Our songs</h2></div>
          {mac && <span className={`pill mac ${mac.is}`}><i />{mac.name}</span>}
        </div>
        {mac?.text && <p className={waits ? "bad" : "small"} role="status">{mac.text}{waits && <> In a hurry? <a href="/">The first page</a> makes a song from a file without the Mac.</>}</p>}
        {bad && <p className="bad" role="alert">{bad}</p>}
        {!songs ? !bad && <p>One moment…</p> : songs.length ? <Days songs={songs} row={(s) => <Row key={s.id} s={s} awake={awake} tell={tell} open={() => open(s)} />} /> : !now ? <p>One moment…</p> : <div className="empty"><DotFigure name="note" /><p>Nothing here yet.<br />Your first song will appear here.</p></div>}
      </section>
    </div>
    </>
  );
}

type Acts = {
  /** the same song in the list right now: the Mac may have made another version of it meanwhile. all = the whole list */
  now: Song; all: Song[];
  close: () => void; again: () => void; redo: (speed: number, move: number) => Promise<void>; rename: (name: string) => Promise<void>; choose: (song: Song, v: Version) => void; renew: () => void;
};
/** A finished song. It opens at once: what is still missing comes while somebody looks at it, and every pad plays as soon as it is here */
function Finished({ song, way, now, all, close, again, redo, rename, choose, renew }: Opened & Acts) {
  useSyncExternalStore(watch, way.look, way.look);
  const { coming } = way, result = coming.song?.result, made = song.made!, newest = versions(now).at(-1) ?? made, [stay, setStay] = useState(false);
  useAwake(!coming.whole && !way.bad);
  const version = <Versions song={now} shown={made} old={outdated(now, all)} choose={(v) => (setStay(true), choose(now, v))} renew={renew} />;
  const bad = way.bad ? <div className="bad" role="alert"><p>{way.bad}</p><button type="button" className="btn small" onClick={again}>Try again</button></div> : undefined;
  if (result) return <Pack made={{ result, bytes: coming.bytes, coming, name: song.renamed && song.name }} again={close} redo={redo} report={(said) => reportOurs(song.id, said)} rename={rename} version={version} stay={stay} old={number(made) < number(newest)} bad={bad} sign={<Sign name={song.sign} />} />;
  return (
    <section className={`card pack${stay ? " stay" : ""}`}>
      <div className="who"><Sign name={song.sign} /><h2>{made.name}</h2></div>
      {version}
      {bad ?? <OnWay share={null} />}
      <div className="row end"><button type="button" className="btn ghost" onClick={close}>Back to the list</button></div>
    </section>
  );
}

const NONE: Chosen = { file: null, part: { from: "0:00", to: "" }, name: "", link: "" };
const plain = (file: File) => file.name.replace(/\.\w{1,5}$/, "");

/** the form. The link or the file stays after sending, because a video often has more than one song */
function Order({ tell }: { tell: (what: object) => Promise<boolean> }) {
  const [song, setSong] = useState(NONE), [want, setWant] = useState<Want>("pads"), [trouble, setTrouble] = useState<Partial<Wrong> | null>(null), [sent, setSent] = useState("");
  /** text = what the page is doing right now. share = null: nobody knows how long it takes */
  const [doing, setDoing] = useState<{ text: string; share: number | null } | null>(null), word = useRef(newAsk()), halt = useRef(new AbortController());
  const { file, part, name, link, long } = song, chosen = !!file || (link !== null && !!videoId(link)), length = chosen && partLength(part.from, part.to, long, LONGEST_US);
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
    const times = readPart(part.from, part.to, long, LONGEST_US), { signal } = (halt.current = new AbortController());
    setSent(""), setTrouble(null);
    if (!chosen) return setTrouble({ text: link !== null ? "Paste a YouTube link first." : "Choose the song first." });
    if ("text" in times) return setTrouble(times), document.getElementById(times.field)?.focus();
    window.dispatchEvent(new Event("quiet"));
    setDoing({ text: "Sending", share: null });
    try {
      const from = file ? await bringFile(file, times.start, times.end, signal) : { link };
      if (!signal.aborted && (await tell({ do: "add", ask: word.current, ...from, ...times, name: name.trim() || (file ? plain(file) : ""), want }))) {
        word.current = newAsk();
        const last = times.open || (!!long && times.end > long - SHORTEST), next = { from: showTime(times.end), to: "" }; // the next song often begins where this one ended
        setSong(last ? { ...NONE, link: link === null ? null : "" } : { ...song, part: next, name: "" });
        setSent(`It is in the list below.${last ? "" : ` For the next song from this ${file ? "file" : "video"}, only write the new times.`}`);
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
        <Choose song={song} set={(news) => (setSong((s) => ({ ...s, ...news })), setSent(""), setTrouble(null))} bad={trouble?.field} links most={LONGEST_US} />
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
                <div className="seg wide" role="group" aria-labelledby="want">{TABS.map((w) => <button key={w} type="button" aria-pressed={w === want} onClick={() => (setWant(w), setSent(""))}>{WANTS[w].title}</button>)}</div>
              </div>
            </div>
          </>
        )}
        {trouble?.text && <p className="bad" role="alert">{trouble.text}</p>}
        {sent && <p className="good" role="status">{sent}</p>}
        {doing ? (
          <div className="doing" role="status">
            <p className="row"><span>{doing.text}</span>{doing.share !== null && <b>{Math.round(doing.share * 100)}%</b>}</p>
            <i className={`bar${doing.share === null ? " wander" : ""}`}><u style={doing.share === null ? undefined : { width: `${doing.share * 100}%` }} /></i>
            {file && <button type="button" className="link quiet" onClick={() => (halt.current.abort(), setDoing(null))}>Cancel</button>}
          </div>
        ) : <button className="btn main big" disabled={!chosen}>{WANTS[want].make}{length && <small>{length}</small>}</button>}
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

function Row({ s, awake, tell, open }: { s: Song; awake: boolean; tell: (what: object) => Promise<boolean>; open: () => void }) {
  const [bad, setBad] = useState(""), [sure, setSure] = useState(false), share = s.now?.share ?? 0, moves = share > 0 && share < 1;
  const { text: times, more } = showPart(s);
  /** how much of the finished file is on this device. null = all of it, or nobody has asked for it */
  const here = useSyncExternalStore(watch, () => percent(s), () => null);
  /** the finished file goes into the share menu. "get" = it is still on its way, "tap" = the device wants one more tap */
  const [gives, setGives] = useState<"get" | "tap" | null>(null), [said, setSaid] = useState(""), ready = useRef<{ mark: string; file: File } | null>(null), busy = atWork(s), list = versions(s);
  const pass = async (again = false) => {
    const mark = `${s.made!.at} ${s.made!.name}`;
    setBad(""), setSaid("");
    try {
      if (ready.current?.mark !== mark) setGives("get"), (ready.current = { mark, file: fileOf({ ...(await fetchNow(s).file()), name: s.renamed && s.name }) });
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
        <Sign name={s.sign} done={s.state === "ready" ? 1 : s.state === "working" ? done(s.want, s.now) : 0} />
        <div className="what">
          <b className="cut">{s.made?.name || s.name || s.now?.title || (s.video ? "A song from YouTube" : "A song from a file")}</b>
          <span className="small">{WANTS[s.want].title}, {s.video ? <a href={`https://youtu.be/${s.video}?t=${Math.floor(s.start)}`} target="_blank" rel="noreferrer">{times}</a> : times}</span>
          <span className="small">Added at {clock(s.at)}{list.length > 1 && `, version ${number(s.made!)}`}</span>
        </div>
        {s.made && <button type="button" className="btn small main" onClick={open}>Open</button>}
        {s.state === "failed" && <button type="button" className="btn small" onClick={() => void tell({ do: "again", id: s.id })}>Try again</button>}
      </div>
      {s.report?.fixed && busy && <p className="small"><b>The tool was repaired after your report.</b> The Mac makes this song again. You can still open the one from before.</p>}
      {s.state === "waiting" && <p className="small">{awake ? "The Mac starts it in a moment." : "It waits for the Mac."}</p>}
      {s.state === "working" && (
        <div className="doing" role="status">
          <p className="row"><span>{stepName(s.want, s.now?.step ?? "", !s.video)}</span>{moves && <b>{Math.round(share * 100)}%</b>}</p>
          <i className={`bar${moves ? "" : " wander"}`}><u style={moves ? { width: `${share * 100}%` } : undefined} /></i>
        </div>
      )}
      {more && <p className="small">It goes on after that. For the rest, add it again with the start {showTime(more)}.</p>}
      {s.error && <p className="bad">{s.error}</p>}
      {s.report && !s.report.fixed && <p className="small">Reported{s.report.urgent && " as very urgent"}. It waits for the repair.</p>}
      {s.report?.fixed && !busy && <div className="row start"><p className="small"><b>The tool was repaired after your report.</b></p><button type="button" className="btn tiny" onClick={() => void tell({ do: "again", id: s.id })}>Make it again</button></div>}
      {s.state === "failed" && !s.report && <details className="fix"><summary>Should this song work? Report it</summary><Report want={s.want} said={s.error} ours send={(said) => reportOurs(s.id, said)} /></details>}
      {bad && <p className="bad" role="alert">{bad}</p>}
      {sure ? <div className="row start"><button type="button" className="btn tiny" onClick={() => void tell({ do: "drop", id: s.id })}>Yes, delete it</button><button type="button" className="btn tiny ghost" onClick={() => setSure(false)}>Keep it</button></div>
        : (
          <div className="row start acts">
            {s.made && (gives === "tap" ? <button type="button" className="btn tiny main" onClick={() => void pass(true)}><Icon name="share" size={14} />Ready. Send it</button>
              : <button type="button" className="link quiet share" disabled={gives !== null} onClick={() => void pass()}><Icon name="share" size={15} />{gives && here ? `${here}%` : "Share"}<span className="off"> {s.name}</span></button>)}
            <button type="button" className="link quiet" onClick={() => setSure(true)}>{s.made || !busy ? "Delete" : "Cancel"}<span className="off"> {s.name}</span></button>
            {!!here && !gives && s.made && <span className="small">On its way to this device: {here}%</span>}
          </div>
        )}
      {said && <p className="small" role="status">{said}</p>}
    </li>
  );
}
