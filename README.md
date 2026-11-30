# Higher Math

A math tutoring site. Students pick their grade, course and the part of the course they're on, then chat with an AI tutor (Claude) about their problems.

## Files

- `index.html`, `style.css`, `app.js`: the website
- `api/chat.js`: the serverless function the chat talks to (`/api/chat`)
- `dev-server.js`: runs everything on your own computer

## Run it on your computer

You need Node.js 18 or newer and an Anthropic API key (from console.anthropic.com).

```bash
npm install
ANTHROPIC_API_KEY=your-key npm run dev
```

Then open http://localhost:3000.

## Put it online (Vercel)

1. Import this GitHub repo as a new project on vercel.com. No build settings needed.
2. In the project's Settings → Environment Variables, add `ANTHROPIC_API_KEY` with your key.
3. Deploy. The chat works at your Vercel URL.

Opening `index.html` straight from your files (or GitHub Pages) shows the whole site, but the chat can't answer there, because the AI part needs the server function.
