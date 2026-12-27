// The big note about the next version. The little picture is a page of clips, as in Ableton Live.
const CLIPS = [["Beat 01", "Filler 02", ""], ["Beat 03", "Filler 04", ""], ["Beat 05", "", "Ending 06"]];
const KIND = ["beat", "fill", "end"];

export const NextVersion = () => (
  <section className="card next" aria-labelledby="next-title">
    <div>
      <p className="kicker">Coming in the next version</p>
      <h2 id="next-title">Your beats, ready in Ableton Live</h2>
      <p>From Remixlive on your phone to Ableton Live on the stage. The same beats and fillers will come as an Ableton set, ready for worship nights and big live meetings.</p>
    </div>
    <div className="clips" aria-hidden="true">
      {CLIPS.map((row, r) => row.map((name, c) => <span key={`${r}${c}`} className={name ? KIND[c] : "empty"}>{name && <><i />{name}</>}</span>))}
    </div>
  </section>
);
