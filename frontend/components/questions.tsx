"use client";
import { useState } from "react";
import type { FigureName } from "@/lib/figures.ts";
import { DotFigure } from "./dots.tsx";
import { useMe } from "./me.tsx";

/** the picture that the dots make while a question is open */
const PICTURES: [RegExp, FigureName][] = [[/open the pads/, "pads"], [/while I wait/, "clock"], [/video/, "film"], [/recording/, "levels"], [/work best/, "star"], [/without the voice/, "mic"], [/beats and the music/, "both"], [/the key/, "keys"], [/clean/, "drum"], [/YouTube/, "play"], [/happens to my song/, "lock"], [/any song/, "yes"]];
const picture = (q: string | null): FigureName => (q ? PICTURES.find(([r]) => r.test(q))?.[1] ?? "note" : "ask");

/** Remixlive draws its own signs on the pads and gives every column one colour */
const SIGNS = " They only look different there: a ring is a beat that repeats, a short line is a filler or the ending. The colour shows the column.";
const OPEN: [string, string] = ["How do I open the pads in Remixlive?", "On an iPhone or iPad, tap “Send to Remixlive” and choose Remixlive in the share menu. If you saved the file, find it in the Files app, tap Share and choose Remixlive. The pads are then in the same places as on this page." + SIGNS];
const SOUND: [string, string] = ["Which recording gives the best beat?", "The original audio file of the song, or a recording with the sound straight from the mixer. That can be audio only or a video, for example your live stream if its sound comes from the mixer. We do not recommend a video that you filmed with a phone or a camera: its microphone hears the whole room and may not catch the beat well."];
const BEST: [string, string] = ["Which songs work best?", "Every song with drums gives pads. The cleanest ones come from songs that play their drums from a loop or a machine. Choose the whole song, not only one verse: the more often a beat comes back, the cleaner it gets. Parts without drums give no pads."];
const TRACK: [string, string] = ["Can I get the song without the voice?", "Yes. Press “Without voice” at the top. You get the part you chose as an MP3, with all its instruments, to sing with. Backing singers go out too, and a little voice can stay in, so listen to it once before you use it."];
const TWO: [string, string] = ["Can I have the beats and the music of the same song?", "Yes, one after the other. When the beats are ready, press “Without voice” at the top: your song is still chosen there, so you only press the button. This counts as two songs."];
const KEY: [string, string] = ["Can I change the key?", "Yes, for a song without the voice. When it is ready, tap + or − next to “Transpose”. One half step is the next key on a piano, black or white. The speed stays the same, so the pads still fit. Your phone or computer makes the new MP3 itself, usually in less than half a minute. One to three half steps sound best. More is possible, but the music sounds less natural then."];
const CLEAN: [string, string] = ["How clean are the drums?", "They are taken out of the finished recording, so a little voice or keyboard can stay in. If the song plays its drums from a loop, we lay all repeats of the beat exactly on top of each other: the drums stay and the voice fades. A live drummer never plays the same bar twice, so there you get the best single bars. Listen to every pad here before you use it in a service."];
const RIGHTS: [string, string] = ["May I use any song?", "Use only songs and beats that you are allowed to use. That is also true for the music without the voice: the song still belongs to the people who made it. If you take a beat or the music from a song that you are not allowed to use, you do that at your own risk, and we are not responsible for it."];

const WEBSITE = [
  OPEN,
  ["Can I use other apps while I wait?", "Yes, as soon as the page says that your song is sent. A song of five minutes needs about two minutes. Was the page closed? Open it again on the same phone within a day: it goes on where it was."],
  ["My video is very big. Can I use it?", "Yes, up to 900 MB. Your own phone or computer takes only the sound of the part you chose out of the video and sends that. For 15 minutes of music this is about 20 MB, so it also works with mobile data."],
  SOUND, BEST, TRACK, TWO, KEY, CLEAN,
  ["Why can’t I paste a YouTube link?", "YouTube does not allow other websites to download its videos or take the sound out of them, and it blocks our server. So choose a file of the song. Is the video on your own channel? Then you can download it in YouTube Studio: open Content, go to the video, open its menu and choose Download."],
  ["What happens to my song?", "It goes to a server that works only for you. That server is deleted after 25 minutes at the latest, with your song on it. The finished file waits for you a little longer and is deleted after two days at the latest. We also keep a code that counts your songs and, if you buy songs, your invoice."],
  RIGHTS,
];
const HOME = [
  [OPEN[0], "Send the saved file to your iPhone or iPad, for example with AirDrop. Then open it and choose Remixlive in the share menu. The pads are in the same places as on this page." + SIGNS],
  SOUND, BEST, TRACK, TWO, KEY, CLEAN,
  ["What happens to my song?", "It stays on this computer. Only a YouTube link needs the internet."],
  RIGHTS,
];

export function Questions() {
  const { me } = useMe(), [open, setOpen] = useState<string | null>(null);
  return (
    <section className="block faq" aria-labelledby="faq-title">
      <div className="faq-side"><h2 id="faq-title">Questions</h2><DotFigure name={picture(open)} /></div>
      <div>
        {(me?.kind === "home" ? HOME : WEBSITE).map(([q, a]) => (
          <details key={q} name="faq" id={q.includes("YouTube") ? "youtube" : undefined} onToggle={(e) => { const is = e.currentTarget.open; setOpen((o) => (is ? q : o === q ? null : o)); }}><summary>{q}</summary><p>{a}</p></details>
        ))}
      </div>
    </section>
  );
}
