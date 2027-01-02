"use client";
import { useEffect, useRef, useState } from "react";
import { FAR, inKey, inWords } from "@/lib/key.ts";
import { LONGEST } from "@/lib/time.ts";
import { Player, useSound } from "./sound.tsx";
import { Take } from "./take.tsx";

/** the music without the voice: hear it, choose the key, take the MP3. long = its length in seconds */
export function Track({ file, long }: { file: File; long: number }) {
  const fits = long <= LONGEST + 1; // another key needs the whole sound in the memory of the device. Half an hour is too much for a phone
  const [steps, setSteps] = useState(0), [made, setMade] = useState(new Map<number, File>()), [share, setShare] = useState(0), [bad, setBad] = useState(false);
  const here = steps ? (made.get(steps) ?? null) : file, place = useRef(0);
  const sound = useSound(here, () => { sound.jump(place.current); }); // at the same place in every key, so they can be compared
  const turn = (by: number) => ((place.current = sound.now), setSteps((s) => Math.max(-FAR, Math.min(FAR, s + by))));

  useEffect(() => setMade(new Map()), [file]); // another name: it stands in the other keys too
  useEffect(() => {
    if (here) return;
    const halt = new AbortController();
    setShare(0), setBad(false);
    const soon = setTimeout(() => void inKey(file, steps, setShare, halt.signal).then(
      (f) => setMade((old) => new Map([...old].slice(-2)).set(steps, f)), // the last three keys stay ready
      (e) => halt.signal.aborted || (console.error(e), setBad(true)),
    ), 500); // more taps may follow
    return () => (clearTimeout(soon), halt.abort());
  }, [here, file, steps]);

  const key = steps ? ` (${steps > 0 ? "+" : "−"}${Math.abs(steps)})` : "";
  return (
    <div className="track">
      {sound.element}
      {bad ? <p className="bad" role="alert">This device could not change the key. Try it again on a computer. The original key still works here.</p>
        : !here ? <div className="making"><p className="small" role="status">Changing the key on your device</p><i className={`bar${share ? "" : " wander"}`}><u style={share ? { width: `${share * 100}%` } : undefined} /></i></div>
        : sound.mute ? <p className="small">Your browser cannot play it here. You can still take the file.</p>
        : <Player sound={sound} mark={[0, sound.now]} />}
      <div className="row">
        {fits && <div className="key-row">
          <span id="key">Transpose</span>
          <div className="seg" role="group" aria-labelledby="key">
            <button type="button" aria-label="One half step lower" disabled={steps <= -FAR} onClick={() => turn(-1)}>−</button>
            <output>{inWords(steps)}</output>
            <button type="button" aria-label="One half step higher" disabled={steps >= FAR} onClick={() => turn(1)}>+</button>
          </div>
        </div>}
        <Take file={here ?? file} wait={!here} send={`Send the MP3${key}`} save={`Download .mp3${key}`} />
      </div>
      <p className="small">{fits ? "Too high to sing? Tap −. Too low? Tap +. One tap is one half step, the next key on a piano. The speed stays the same." : `Another key works for up to ${LONGEST / 60} minutes. This one is longer, so choose a shorter part for that.`}</p>
    </div>
  );
}
