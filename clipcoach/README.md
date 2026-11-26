# ClipCoach

Edit, predict and schedule short videos. `index.html` is the whole app.

## Demo mode (no setup)
Open `index.html` in a browser. Editing, the viral estimate and the schedule queue all work; "Connect" is simulated and **nothing is posted**.

## Live mode (real YouTube posting)
1. In Google Cloud Console: create a project → enable **YouTube Data API v3** → OAuth consent screen → create an **OAuth client (Web)**.
   Add the redirect URI `http://localhost:8787/auth/youtube/callback` (use your real `BASE_URL` in production).
2. Run:
   ```bash
   YT_CLIENT_ID=… YT_CLIENT_SECRET=… BASE_URL=http://localhost:8787 node clipcoach/server/server.js
   ```
3. Open `http://localhost:8787`, go to **Connections → YouTube → Connect**, then schedule a post.

The server (Node 18+, no dependencies) keeps the video and OAuth tokens in `server/data/` and uploads at the scheduled time, even if the browser is closed.

Notes
- Videos from unverified Google API projects are forced to **private** by YouTube until the project passes an API audit. Set `YT_PRIVACY=private|unlisted|public` to choose the requested value.
- Uploads are `.webm` (what the in-browser renderer produces). YouTube accepts it.
- Sessions are a cookie per browser, which suits a single user or a small private deployment. For multiple real users, add proper sign-in, encrypt tokens at rest and put it behind HTTPS.

## Not available yet
- **TikTok** needs an approved Content Posting API app. **Instagram** needs a Meta app with `instagram_content_publish` approval and a Business/Creator account. Both show as "not available yet" instead of pretending to work. Add them in `runDue()` in `server/server.js` once you have approval.
