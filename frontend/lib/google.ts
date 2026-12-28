// "Sign in with Google": Google tells the page who the visitor is, and we check Google's signature here.
import { createRemoteJWKSet, jwtVerify } from "jose";
import { stamp } from "./keys.ts";

const env = process.env;
export const clientId = () => env.GOOGLE_CLIENT_ID?.trim() || null;
const keys = createRemoteJWKSet(new URL(env.VERCEL ? "https://www.googleapis.com/oauth2/v3/certs" : (env.GOOGLE_KEYS ?? "https://www.googleapis.com/oauth2/v3/certs")));

/** a code made from an e-mail address. We only compare it with the owner's, the address itself is never kept */
export const mailCode = (mail: string) => stamp("mail", mail.trim().toLowerCase(), 24);

/** who signed in: the code of the account and the code of its address. null = this is not a real, fresh answer from Google for our site */
export async function account(credential: string) {
  const audience = clientId();
  if (!audience || credential.length > 5000) return null;
  try {
    const { payload } = await jwtVerify(credential, keys, { audience, issuer: ["https://accounts.google.com", "accounts.google.com"], algorithms: ["RS256"], maxTokenAge: "1h" });
    return payload.sub && payload.email_verified === true ? { who: `g-${stamp("google", payload.sub, 24)}`, mail: mailCode(String(payload.email)) } : null;
  } catch {
    return null;
  }
}
