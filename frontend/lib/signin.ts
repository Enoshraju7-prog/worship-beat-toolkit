// Which way Google can answer in this browser. Some ad and pop-up blockers take `window.open` away from every
// *.vercel.app page: Google's button then crashes without a word. Chrome can also ask by itself, without a pop-up.
export type Way = "popup" | "browser" | "none";

export const way = (w: { open?: unknown; IdentityCredential?: unknown }): Way =>
  typeof w.open === "function" ? "popup" : "IdentityCredential" in w ? "browser" : "none";

/** what to tell a visitor who clicked and got nothing back */
export const stuck = (w: Way) =>
  w === "browser"
    ? "Chrome asks in its own window, near the top of the browser. Is there none? Then turn off your ad or pop-up blocker for this page and load it again, or use a private window."
    : w === "popup"
    ? "Did no Google window open? Allow pop-ups for this page, or turn off your ad blocker here. Then load the page again."
    : "An ad or pop-up blocker in your browser stops Google’s window on this page. Turn it off for this page and load it again, or use a private window.";
