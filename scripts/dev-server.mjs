// Local dev server: serves /public and the same /api handler Netlify runs.
// Usage: put GROQ_API_KEY in .env, then `npm run dev` (or `npm run mock` with no key).
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
if (fs.existsSync(path.join(root, ".env"))) {
  for (const line of fs.readFileSync(path.join(root, ".env"), "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}
const { handle } = await import("../lib/judge.mjs");

const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png" };
const pub = path.join(root, "public");

http
  .createServer(async (req, res) => {
    if (req.url === "/api" && req.method === "POST") {
      let raw = "";
      for await (const c of req) raw += c;
      try {
        const { status, json } = await handle(JSON.parse(raw || "{}"));
        res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(json));
      } catch (e) {
        console.error(e);
        res.writeHead(502, { "Content-Type": "application/json" }).end(JSON.stringify({ error: "The judge is napping. Try again." }));
      }
      return;
    }
    const p = path.normalize(path.join(pub, decodeURIComponent(req.url.split("?")[0]) === "/" ? "index.html" : decodeURIComponent(req.url.split("?")[0])));
    if (!p.startsWith(pub) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) return res.writeHead(404).end("Not found");
    res.writeHead(200, { "Content-Type": types[path.extname(p)] || "application/octet-stream" });
    fs.createReadStream(p).pipe(res);
  })
  .listen(process.env.PORT || 8888, () => console.log(`SPAN running at http://localhost:${process.env.PORT || 8888}${process.env.MOCK ? " (MOCK judge)" : ""}`));
