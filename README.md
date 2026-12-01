# Higher Math

A math tutoring site. Students pick their grade, course and the part of the course they're on, then chat with an AI tutor (Google Gemini) about their problems.

## Files

For a full walkthrough of every file, see [docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md).


- `index.html`, `style.css`, `app.js`: the website
- `api/chat.js`: the serverless function the chat talks to (`/api/chat`)
- `lib/rate-limit.js`: counts requests per device and enforces the daily limit
- `dev-server.js`: runs everything on your own computer

## Run it on your computer

You need Node.js 18 or newer and a Gemini API key (from aistudio.google.com).

```bash
npm install
GEMINI_API_KEY=your-key npm run dev
```

Then open http://localhost:3000.

## Put it online (Vercel)

1. Import this GitHub repo as a new project on vercel.com. No build settings needed.
2. In the project's Settings → Environment Variables, add `GEMINI_API_KEY` with your key. Optional: add `GEMINI_MODEL` to use a different Gemini model (the default is `gemini-3.1-flash-lite`). If that model is busy or missing, the chat retries, then tries any `GEMINI_FALLBACK_MODELS` (comma-separated), then asks Google which models your key can use and picks one. Visit `/api/chat` on your Vercel site to see which models your key can use.
3. Deploy. The chat works at your Vercel URL.
4. For the daily request limit (100 per device per day), go to the project's Storage tab, add **Upstash Redis** (free plan), and connect it to this project. Vercel adds the connection settings for you; redeploy afterwards. Set `DAILY_REQUEST_LIMIT` to change the number.

The copy on GitHub Pages (and `index.html` opened from your files) sends chat messages to the Vercel site, since GitHub Pages can't run the server function. If your Vercel address changes, update `VERCEL_SITE` in `app.js`.
