import type { Metadata } from "next";
import { Mark } from "@/components/icons.tsx";
import { DAYS } from "@/lib/report.ts";

export const metadata: Metadata = { title: "Privacy: Worship Beats", description: "What this site does with your song and what it remembers." };

export default function Privacy() {
  return (
    <>
      <header className="top wrap"><a href="/" className="brand"><Mark /><b>Worship Beats</b></a></header>
      <main className="wrap text">
        <h1>Privacy</h1>
        <h2>Your song</h2>
        <p>If your file is big, your own device takes the sound of the chosen part out of it and sends only that. The pictures of a video never leave your device. The sound goes to a server that is started only for this one song. It makes the pads or the music without the voice, and is deleted after 25 minutes at the latest, with your song on it. We keep no copy of your song, unless you report it. A copy of the finished file waits in a private store, in case your phone loses the connection. It is deleted by itself after two days at the latest. If you change the key of your music, your own device does that and nothing is sent.</p>
        <h2 id="report">If you report a song</h2>
        <p>Only when you press “Send the report”, we get the part of the song you chose, what the tool made of it, and your words. Nobody but the maker of this site can open it. It is used to find mistakes and to test new versions of the tool. It is deleted from this site after {DAYS} days. The maker may keep a copy longer on their own computer, for these tests. It is never published. On the private page the song itself is not sent again.</p>
        <h2>What we remember</h2>
        <p>We have to count songs, so we keep one code that is made from your Google account and one that is made from your internet connection, the time of each song and, if you buy songs, which code or plan they belong to. Nobody can turn these codes back into your account or your address. We do not keep your name, your e-mail address or your picture.</p>
        <h2>If you buy songs</h2>
        <p>You pay from your own UPI app, straight to us, so this site never sees your bank details. For your invoice we keep the name you give us, the reference number of the payment, the date and the amount. Everybody who has the link to your invoice can open it, so send it only to people who may see it.</p>
        <h2>On your device</h2>
        <p>A few small cookies remember your sign-in, your free songs and the codes you bought. Your browser also keeps your last song with beats and your last song without the voice, the sound that was sent for them, what you made last, and your choice of light or dark. On the private page it keeps the finished songs that are in the list, until you sign out. There are no advertisements and no trackers.</p>
        <h2>Who helps us</h2>
        <p>Vercel runs this site, its servers and its store, in the United States. Google confirms who you are when you sign in. If a monthly plan is offered, Razorpay takes the payment, and we never see your card or bank details.</p>
        <p><a href="/">Back to the tool</a></p>
      </main>
    </>
  );
}
