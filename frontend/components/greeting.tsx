"use client";
import { useEffect, useState } from "react";

/** says hello by the clock of the visitor, in English and in Telugu */
export function Greeting() {
  const [[hello, telugu], set] = useState(["Welcome.", ""]);
  useEffect(() => {
    const h = new Date().getHours(), [en, te] = h < 4 || h > 21 ? ["Still awake?", "శుభ రాత్రి"] : h < 12 ? ["Good morning.", "శుభోదయం"] : h < 17 ? ["Good afternoon.", "శుభ మధ్యాహ్నం"] : ["Good evening.", "శుభ సాయంత్రం"];
    set([en, te]);
  }, []);
  return <><p className="kicker">Our private page{telugu && <span lang="te">{telugu}</span>}</p><h1>{hello}<br />What shall we play?</h1></>;
}
