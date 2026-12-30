# Google sign-in troubleshooting handoff

**Last updated:** 2026-12-30  
**Production:** https://worship-beats.vercel.app  
**Issue reported by owner:** New Google accounts can sign in, but the owner's existing Google account (username enoshraju7) still does not appear to sign in successfully.

## Read this first

Do not assume this is an owner-role/allow-list problem. There are two separate stages:

1. **Authentication:** Google's ID token is returned to the browser, verified by the server, and written into the signed me cookie.
2. **Authorization:** after authentication succeeds, the signed-in Google email is compared with the owner/friend lists to decide whether the account has unlimited access and can open the private page/shop.

The PRIMARY_OWNER_EMAIL change below only addresses stage 2. It cannot fix a failure in the Google callback, ID-token verification, cookie creation, or session lookup. The root cause is still **unconfirmed**.

## Changes already made

### 1. Owner recognition patch

File: frontend/lib/visitor.ts

Commit: b5c470b716af305dcbfd3e8d11219c3b23b2d037

Changed isOwner() to:
- reject local HOME mode as before;
- accept a valid owner-link cookie as before;
- read the verified Google account's stored mail stamp;
- compare it with mailCode(process.env.PRIMARY_OWNER_EMAIL), if that environment variable is set;
- retain the existing OWNER_ACCOUNTS list check.

The account email is converted to a keyed HMAC stamp by mailCode(); no plaintext owner email is needed in the public repository.

### 2. Vercel Production environment

Added PRIMARY_OWNER_EMAIL to the worship-beats Vercel project, target production, as a sensitive/secret variable. Its value is intentionally not recorded in this repository.

The deployment below was created after the variable was added, so it should have inherited the Production variable. Verify this through Vercel's environment-variable UI if necessary; do not expose or print secret values.

### 3. Production deployment

Deployment ID: dpl_2ngGKFfRk2Lh9AV9noBD8K9scutC  
Source: main, commit b5c470b716af305dcbfd3e8d11219c3b23b2d037  
Result observed: READY  
Production alias observed: https://worship-beats.vercel.app

Build log showed:
- Next.js compilation succeeded;
- TypeScript completed;
- static page generation completed;
- deployment reached READY.

This proves the owner-role code deployed. It does **not** prove that the existing Google account can authenticate.

### 4. Regression test

File: frontend/tests/one-free-song.test.ts

Added a test that sets PRIMARY_OWNER_EMAIL to a synthetic test address, signs in using a verified mock Google token for that address, and asserts the visitor becomes owner. The synthetic address is deliberate; never commit the real owner's personal email.

Test-only commits after the production deployment:
- 69e5bc3168e09b73c2ea41889187777fe825c730
- 92b56a5c624aee2b15c2e4d108374493dab4f67b

The test was added to source after the production deployment. See the CI result below; the source test commit was not part of the production deployment.

### CI result for the regression test

GitHub Actions run 52719029342 for test commit 92b56a5c624aee2b15c2e4d108374493dab4f67b completed successfully: Website (npm build, check, and tests), Beat engine, and Scripts of the skills all reported success. This verifies the automated suite and the synthetic primary-owner test; it still does not verify a real sign-in with the owner's Google account.

## Relevant sign-in code path

1. frontend/components/me.tsx
   - signIn() loads https://accounts.google.com/gsi/client;
   - initializes Google Identity Services in popup mode;
   - callback receives credential;
   - calls send("/api/me", { credential });
   - on success calls look(), which GETs /api/me, then closes the dialog;
   - on POST failure, the error is shown inside the dialog.

2. frontend/app/api/me/route.ts
   - POST rejects a foreign/missing origin via foreign(req);
   - calls account(String(b.credential ?? ""));
   - returns HTTP 401 with "Google did not confirm this sign-in. Please try again." if verification fails;
   - otherwise calls enter(who) to set the signed me cookie;
   - GET calls visitor() and reports kind and account.

3. frontend/lib/google.ts
   - verifies Google's JWT with jose.jwtVerify;
   - audience must equal GOOGLE_CLIENT_ID;
   - issuer must be Google's accounts issuer;
   - algorithm is RS256, token max age is one hour;
   - requires email_verified === true;
   - returns a Google-subject stamp and an HMAC email stamp.

4. frontend/lib/visitor.ts
   - signedIn() reads and verifies the me cookie via unseal("me", ...);
   - enter() writes me using seal("me", ...);
   - owner/friend classification happens after the session is read.

5. frontend/lib/keys.ts
   - APP_SECRET signs/verifies the me cookie and email stamps.
   - If the Production APP_SECRET changed, previously issued cookies/stamps become invalid. A fresh sign-in should write a new cookie, but verify the POST and subsequent GET to establish that.

## Evidence gathered so far

- Owner reports that **new Google accounts work**, while the existing owner account does not.
- The browser tab was on /us (the private page) and displayed: "This page is private. Sign in with your own Google account." The tab text alone does not reveal whether the popup callback ran.
- Vercel showed GOOGLE_CLIENT_ID, APP_SECRET, OWNER_ACCOUNTS, FRIEND_ACCOUNTS, and now PRIMARY_OWNER_EMAIL configured for Production. Secret values were not inspected or recorded.
- Vercel runtime error query for /api/me and all routes returned no runtime-error clusters for the checked hour. Runtime log queries did not return request records. This is not proof that the endpoint was never called.
- Earlier screenshots showed the Google account chooser. No actual /api/me POST response, browser console error, or Google callback payload has been captured yet.
- No real sign-in was performed using the owner's account by the assistant.

## Next debugging steps — do these in order

1. Reproduce with the owner account on https://worship-beats.vercel.app/ (not only /us). Use a fresh hard refresh. Click the whole Google button and select the owner's account.
2. In Chrome DevTools → Network, enable Preserve log, filter api/me, and repeat sign-in.
   - If there is **no POST**: investigate Google Identity Services script loading, popup blocking, credential callback, extensions/privacy settings, and browser console errors.
   - If POST is **403**: inspect the request's Origin/Host and the foreign() check. Do not weaken the same-origin security check without a demonstrated need.
   - If POST is **401**: the failure is before owner matching. Inspect the actual response and verify the Production Google client ID matches the OAuth client used by the deployed page; confirm the token audience, issuer, verified-email claim, and JWT key retrieval. Do not bypass JWT verification.
   - If POST is **200**: check the response has ok: true, then inspect the next GET /api/me. If account:false or kind:nobody, investigate cookie persistence, cookie attributes/domain/path, and APP_SECRET consistency across production functions.
   - If GET is account:true and kind:free: authentication works; investigate primary-owner matching/secret stamp mismatch and check the exact (private) Production variable value in Vercel without printing it.
   - If GET is kind:owner but /us still denies access: investigate client state refresh/race and Us() rendering.
3. Check the browser console and preserve exact status/error text. Never paste an ID token, cookie, secret, or full Authorization header into chat, logs, GitHub, or this handoff. Redact email addresses if sharing screenshots.
4. Run frontend tests/build before another production deploy. Then deploy the exact tested commit and verify the production alias and actual owner-account sign-in.

## Important guardrails

- Do not claim this is fixed until a real owner-account sign-in is verified.
- Do not add auth bypasses, allow any email, skip JWT verification, weaken foreign(), or make /us public.
- Do not put the owner's real email, Google ID token, cookie, APP_SECRET, GOOGLE_CLIENT_ID, or other secret values in Git.
- The currently deployed fix is specifically owner authorization. Continue investigating authentication/session behavior if the owner account still cannot sign in.
