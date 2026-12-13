// Dev server lokal (statis + /api/*) — di Vercel semua ditangani platform.
// Pakai: npm run dev  -> http://localhost:3000
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));

// Muat .env lokal bila ada (di Vercel env var disuntik platform)
try {
  process.loadEnvFile(path.join(ROOT, ".env"));
} catch (error) {
  /* .env tidak ada — pakai default / env shell */
}

const PORT = Number(process.env.PORT || 3000);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".ico": "image/x-icon"
};

const ROUTES = {
  "/api/auth/login": "api/auth/login.js",
  "/api/auth/logout": "api/auth/logout.js",
  "/api/auth/me": "api/auth/me.js",
  "/api/invitation": "api/invitation.js",
  "/api/guests": "api/guests.js",
  "/api/rsvp": "api/rsvp.js",
  "/api/clients": "api/clients.js",
  "/api/blob-upload": "api/blob-upload.js",
  "/api/blob-webhook": "api/blob-webhook.js",
  "/api/blob-delete": "api/blob-delete.js"
};

function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      const text = Buffer.concat(chunks).toString("utf8");
      if (!text) return resolve({});
      try {
        resolve(JSON.parse(text));
      } catch (e) {
        resolve({});
      }
    });
    req.on("error", () => resolve({}));
  });
}

function shimResponse(res) {
  return {
    headers: {},
    setHeader(name, value) {
      this.headers[name] = value;
      res.setHeader(name, value);
      return this;
    },
    status(code) {
      this.statusCode = code;
      res.statusCode = code;
      return this;
    },
    json(payload) {
      if (!res.headersSent) res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(JSON.stringify(payload));
      return this;
    }
  };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  const pathname = decodeURIComponent(url.pathname);

  if (ROUTES[pathname]) {
    const file = path.join(ROOT, ROUTES[pathname]);
    req.query = Object.fromEntries(url.searchParams.entries());
    req.body = await readBody(req);
    const mod = await import(pathToFileURL(file).href + `?t=${Date.now()}`);
    try {
      await mod.default(req, shimResponse(res));
      if (!res.writableEnded) res.end();
    } catch (err) {
      console.error("[dev-server]", pathname, err);
      if (!res.headersSent) {
        res.statusCode = 500;
        res.setHeader("Content-Type", "application/json");
      }
      if (!res.writableEnded) res.end(JSON.stringify({ error: String(err && err.message || err) }));
    }
    return;
  }

  let rel = pathname === "/" ? "/index.html" : pathname;
  const SECRET_PATH = "/sdnUUfcj^&76/mcvd&68KNc65";
  if (rel === SECRET_PATH) rel = "/dashboard.html";
  if (rel === SECRET_PATH + "/login") rel = "/login.html";
  const filePath = path.join(ROOT, rel.replace(/^\/+/, ""));
  if (!filePath.startsWith(ROOT) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.statusCode = 404;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.end("404 Not Found");
    return;
  }
  res.setHeader("Content-Type", MIME[path.extname(filePath).toLowerCase()] || "application/octet-stream");
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, () => {
  console.log(`Dev server: http://localhost:${PORT}`);
  console.log(`Login:      http://localhost:${PORT}/sdnUUfcj%5E&76/mcvd&68KNc65/login`);
  console.log(`Dashboard:  http://localhost:${PORT}/sdnUUfcj%5E&76/mcvd&68KNc65`);
});
