"use client";
import { useEffect, useState } from "react";
import { Icon } from "./icons.tsx";

/** a finished file: a phone sends it straight into another app, a computer saves it */
export function Take({ file, send, save, wait }: { file: File; send: string; save: string; wait?: boolean }) {
  const [share, setShare] = useState(false);
  useEffect(() => setShare(!!navigator.canShare?.({ files: [file] }) && matchMedia("(pointer: coarse)").matches), [file]);

  const keep = () => {
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(file), download: file.name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 600_000); // an iPhone asks first, and the answer may take a while
  };
  const toApp = () => navigator.share({ files: [file] }).catch((e: Error) => e.name !== "AbortError" && keep());

  return (
    <div className="take">
      {share && <button className="btn main" disabled={wait} onClick={() => void toApp()}><Icon name="share" />{send}</button>}
      <button className={`btn${share ? " ghost" : " main"}`} disabled={wait} onClick={keep}><Icon name="down" />{share ? "Save file" : save}</button>
    </div>
  );
}
