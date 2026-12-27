"use client";
import { useMe } from "./me.tsx";

const OPEN: [string, string] = ["How do I open the pads in Remixlive?", "On an iPhone or iPad, tap “Send to Remixlive” and choose Remixlive in the share menu. If you saved the file, find it in the Files app, tap Share and choose Remixlive. The pads are then in the same places as on this page."];
const BEST: [string, string] = ["Which songs work best?", "Songs with steady drums. Choose the whole song, not only one verse: then there is more to choose from. Parts without drums give no pads."];
const CLEAN: [string, string] = ["How clean are the drums?", "They are taken out of the finished recording, so a little voice or keyboard always stays in. Listen to every pad here before you use it in a service."];
const RIGHTS: [string, string] = ["May I use any song?", "Use only recordings that you have permission to use."];

const WEBSITE = [
  OPEN,
  ["Can I use other apps while I wait?", "Yes, as soon as the page says that your song is sent. Come back after about two minutes, and your pads are there. Was the page closed? Open it again on the same phone within a day: it goes on where it was."],
  BEST, CLEAN,
  ["Why can’t I paste a YouTube link?", "YouTube does not allow other websites to download its videos or take the sound out of them, and it blocks our server. So choose a file of the song. Is the video on your own channel? Then you can download it in YouTube Studio: open Content, go to the video, open its menu and choose Download."],
  ["What happens to my song?", "It goes to a server that works only for you. That server is deleted after 12 minutes at the latest, with your song on it. The finished pads wait for you a little longer and are deleted after two days at the latest. We also keep a code that counts your songs and, if you buy songs, your invoice."],
  RIGHTS,
];
const HOME = [
  [OPEN[0], "Send the saved file to your iPhone or iPad, for example with AirDrop. Then open it and choose Remixlive in the share menu. The pads are in the same places as on this page."],
  BEST, CLEAN,
  ["What happens to my song?", "It stays on this computer. Only a YouTube link needs the internet."],
  RIGHTS,
];

export function Questions() {
  const { me } = useMe();
  return (
    <section className="block faq" aria-labelledby="faq-title">
      <h2 id="faq-title">Questions</h2>
      {(me?.kind === "home" ? HOME : WEBSITE).map(([q, a]) => <details key={q} id={q.includes("YouTube") ? "youtube" : undefined}><summary>{q}</summary><p>{a}</p></details>)}
    </section>
  );
}
