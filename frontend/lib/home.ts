/** true when the site runs on your own computer (npm run home). Then YouTube links work and nothing is counted */
export const HOME = process.env.BEATS_AT === "home" && !process.env.VERCEL;
