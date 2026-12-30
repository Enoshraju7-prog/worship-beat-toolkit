"use client";
import { useEffect, useState } from "react";

/** says hello by the clock of the visitor */
export function Greeting() {
  const [hello, set] = useState("Welcome.");
  useEffect(() => { const h = new Date().getHours(); set(h < 4 || h > 21 ? "Still awake?" : h < 12 ? "Good morning." : h < 17 ? "Good afternoon." : "Good evening."); }, []);
  return <><p className="kicker">Our private page</p><h1>{hello}<br />What shall we play?</h1></>;
}
