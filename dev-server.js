// Run the site on your own computer: npm install, then
//   GEMINI_API_KEY=your-key npm run dev
// and open http://localhost:3000

import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { Readable } from "node:stream";
import { POST } from "./api/chat.js";

const PORT = Number(process.env.PORT) || 3000;
const ROOT = process.cwd();
const PUBLIC_FILES = new Set(["/index.html", "/style.css", "/app.js", "/favicon.svg"]);
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);

  if (url.pathname === "/api/chat" && req.method === "POST") {
    const abort = new AbortController();
    res.on("close", () => abort.abort());

    const request = new Request(url, {
      method: "POST",
      headers: req.headers,
      body: Readable.toWeb(req),
      duplex: "half",
      signal: abort.signal,
    });
    const response = await POST(request);

    res.writeHead(response.status, Object.fromEntries(response.headers));
    if (response.body) {
      Readable.fromWeb(response.body).pipe(res);
    } else {
      res.end();
    }
    return;
  }

  const path = url.pathname === "/" ? "/index.html" : normalize(url.pathname);
  if (!PUBLIC_FILES.has(path)) {
    res.writeHead(404).end("Not found");
    return;
  }

  const file = await readFile(join(ROOT, path));
  res.writeHead(200, { "Content-Type": TYPES[extname(path)] }).end(file);
});

server.listen(PORT, () => {
  console.log(`Higher Math is running at http://localhost:${PORT}`);
});
