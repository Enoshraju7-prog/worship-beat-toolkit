// "Sign in with Google": Google tells the page who the visitor is, and we check Google's signature here.
import { createRemoteJWKSet, jwtVerify } from "jose";
import { stamp } from "./keys.ts";

const env = process.env;
export const clientId = () => env.GOOGLE_CLIENT_ID?.trim() || null;
const keys = createRemoteJWKSet(new URL(env.VERCEL ? "https://www.googleapis.com/oauth2/v3/certs" : (env.GOOGLE_KEYS ?? "https://www.googleapis.com/oauth2/v3/certs")));

/** the visitor's number, or null if this is not a real, fresh answer from Google for our site */
export async function account(credential: string) {
  const audience = clientId();
  if (!audience || credential.length > 5000) return null;
  try {
    const { payload } = await jwtVerify(credential, keys, { audience, issuer: ["https://accounts.google.com", "accounts.google.com"], algorithms: ["RS256"], maxTokenAge: "1h" });
    return payload.sub && payload.email_verified === true ? `g-${stamp("google", payload.sub, 24)}` : null;
  } catch {
    return null;
  }
}
