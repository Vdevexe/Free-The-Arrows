#!/usr/bin/env node
/* Tiny static server for local development only (serves dist/).
   Not for publishing/hosting. Usage: npm run dev  (builds first) */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const dist = join(dirname(fileURLToPath(import.meta.url)), "..", "dist");
const types = { ".html": "text/html", ".mp3": "audio/mpeg", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };
const port = Number(process.env.PORT || 5173);
createServer(async (req, res) => {
  let path = decodeURIComponent(req.url.split("?")[0]).replace(/\\/g, "/");
  if (path === "/" || path === "") path = "/index.html";
  const file = join(dist, normalize(path.replace(/^\/+/, "")));
  if (!file.startsWith(dist)) { res.writeHead(403).end(); return; }
  try {
    const data = await readFile(file);
    res.writeHead(200, { "content-type": types[extname(file)] || "application/octet-stream" });
    res.end(data);
  } catch { res.writeHead(404).end("not found"); }
}).listen(port, () => console.log(`dev server: http://localhost:${port}/ (dist/, local only)`));
