import { Beat } from "@/components/beat.tsx";
import { Demo } from "@/components/demo.tsx";
import { Paper } from "@/components/dots.tsx";
import { Mark } from "@/components/icons.tsx";
import { Maker } from "@/components/maker.tsx";
import { Header, MeProvider } from "@/components/me.tsx";
import { NextVersion } from "@/components/next-version.tsx";
import { Plan } from "@/components/plan.tsx";
import { Questions } from "@/components/questions.tsx";
import { Story } from "@/components/story.tsx";

export default function Page() {
  return (
    <MeProvider>
      <Paper />
      <a className="skip" href="#main">Skip to the tool</a>
      <Header />
      <main className="wrap" id="main">
        <div className="hero">
          <div className="say">
            <h1>Turn a song into <em>live drum pads</em></h1>
            <p className="lede">Choose a song. You get one Remixlive file with its real drums: beats that keep looping, and fillers that play once. Or take the voice out, and sing with the music in your own key.</p>
            <p className="first">First time here? <a href="/introduction.pdf">Drums without a drummer</a> shows how a small church uses it. <a href="/guide.pdf">The small guide</a> shows every button.</p>
          </div>
          <Maker />
          <Demo />
        </div>
        <Story />
        <NextVersion />
        <Plan />
        <Questions />
        <section className="card about" aria-labelledby="about-title">
          <Mark />
          <div>
            <h2 id="about-title">About</h2>
            <p>Worship Beats turns the drums of a song into pads, so worship teams can play them live. It can also take the voice out of a song, so you can sing with the music. Created by <b>Enosh RD</b>. Most of the code was written by <b>Claude</b>, an AI.</p>
          </div>
        </section>
        <Beat />
      </main>
      <footer className="wrap foot"><p>Worship Beats is an independent tool. It is not connected to Remixlive, Mixvibes, Ableton or YouTube.</p><p><a href="/privacy">Privacy</a></p></footer>
    </MeProvider>
  );
}
