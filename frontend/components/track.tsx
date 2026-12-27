"use client";
import { Player, useSound } from "./sound.tsx";
import { Take } from "./take.tsx";

/** the music without the voice: hear it, then take the MP3 */
export function Track({ file }: { file: File }) {
  const sound = useSound(file);
  return (
    <div className="track">
      {sound.element}
      <div className="row"><h3>Music without the voice</h3><Take file={file} send="Send the MP3" save="Download .mp3" /></div>
      {sound.mute ? <p className="small">Your browser cannot play it here. You can still take the file.</p> : <Player sound={sound} mark={[0, sound.now]} />}
      <p className="small">Listen to it once before you use it. Backing singers go out too, and a little voice can stay in.</p>
    </div>
  );
}
