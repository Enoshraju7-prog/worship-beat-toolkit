# Claude Code project notes

Before making changes to this repository, read:
- docs/14-google-sign-in-handoff.md for the active Google Sign-In issue and deployment history.
- README.md for project overview.
- Relevant skills under skills/ before touching beat extraction or audio-processing behavior.

## Active issue

The owner reported that newly created Google accounts can sign in, but the existing owner Google account cannot. The owner-recognition patch is deployed, but the actual sign-in problem has **not** been verified as fixed. Do not make another speculative deployment. Follow the Network/HTTP-status decision tree in docs/14-google-sign-in-handoff.md.

## Security

Never bypass Google ID-token verification, the same-origin check, or private-page authorization. Never commit real credentials, ID tokens, cookies, or secret values. Keep the owner's email in Vercel's sensitive Production environment variable, not in source code.
