const http = require("http");
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const api = require("./api");
const store = require("./store");

const ROOT = path.resolve(__dirname, "..");
const PORT = +process.env.PORT || 8080;
const HOST = process.env.HOST || "0.0.0.0";
const MAX_BODY = 8 * 1024 * 1024;

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".fbx": "application/octet-stream",
  ".glb": "model/gltf-binary",
  ".woff2": "font/woff2",
};
const GZIP = new Set([".html", ".js", ".css", ".json", ".svg"]);
const gzipCache = new Map();

const CONFIG = 'window.BOUNDED_SERVER = "";\n';

function clientIp(req) {
  const forwarded =
    req.headers["cf-connecting-ip"] ||
    String(req.headers["x-forwarded-for"] || "")
      .split(",")[0]
      .trim();
  return forwarded || req.socket.remoteAddress || "";
}

function send(res, status, body, headers) {
  res.writeHead(status, { "X-Content-Type-Options": "nosniff", ...headers });
  res.end(body);
}

function json(res, status, value) {
  send(res, status, JSON.stringify(value), {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(new Error("too large"));
        req.destroy();
      } else chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

async function handleApi(req, res, pathname) {
  if (pathname === "/api/ping") return json(res, 200, { ok: true });
  if (req.method !== "POST") return json(res, 405, { error: "POST only" });
  const ip = clientIp(req);
  let body;
  try {
    const text = await readBody(req);
    body = text ? JSON.parse(text) : {};
  } catch (error) {
    return json(res, 400, { error: "Bad request" });
  }
  const header = String(req.headers.authorization || "");
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const ctx = api.context(token);
  try {
    if (pathname.startsWith("/api/auth/")) {
      const out = await api.auth(pathname.slice(10), body, ctx, ip);
      return json(res, 200, out);
    }
    if (pathname === "/api/query") return json(res, 200, { result: api.query(ctx, body) });
    if (pathname === "/api/rpc")
      return json(res, 200, { result: api.rpc(ctx, String(body.name || ""), body.args) });
  } catch (error) {
    console.error(error);
    return json(res, 500, {
      result: { data: null, error: { message: "Server error.", code: "500" } },
    });
  }
  return json(res, 404, { error: "Not found" });
}

function serveFile(req, res, file) {
  fs.stat(file, (error, stat) => {
    if (error || !stat.isFile())
      return send(res, 404, "Not found", { "Content-Type": "text/plain" });
    const ext = path.extname(file).toLowerCase();
    const etag = `"${stat.size}-${Math.trunc(stat.mtimeMs)}"`;
    const headers = {
      "Content-Type": TYPES[ext] || "application/octet-stream",
      "Cache-Control": "no-cache",
      ETag: etag,
    };
    if (req.headers["if-none-match"] === etag) return send(res, 304, "", headers);
    const wantsGzip =
      GZIP.has(ext) && /\bgzip\b/.test(String(req.headers["accept-encoding"] || ""));
    if (wantsGzip) {
      let cached = gzipCache.get(file);
      if (!cached || cached.etag !== etag) {
        cached = { etag, data: zlib.gzipSync(fs.readFileSync(file)) };
        gzipCache.set(file, cached);
      }
      return send(res, 200, req.method === "HEAD" ? "" : cached.data, {
        ...headers,
        "Content-Encoding": "gzip",
        Vary: "Accept-Encoding",
      });
    }
    res.writeHead(200, {
      "X-Content-Type-Options": "nosniff",
      ...headers,
      "Content-Length": stat.size,
    });
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(file).pipe(res);
  });
}

const BLOCKED = ["/server", "/.git", "/node_modules"];

function handleStatic(req, res, pathname) {
  if (req.method !== "GET" && req.method !== "HEAD") return send(res, 405, "Method not allowed");
  let rel;
  try {
    rel = decodeURIComponent(pathname);
  } catch (error) {
    return send(res, 400, "Bad request");
  }
  if (rel.endsWith("/")) rel += "index.html";
  if (rel === "/js/seed.js")
    return send(res, 200, req.method === "HEAD" ? "" : "window.BOUNDED_SEED = null;\n", {
      "Content-Type": TYPES[".js"],
      "Cache-Control": "no-cache",
    });
  if (rel === "/js/config.js")
    return send(res, 200, req.method === "HEAD" ? "" : CONFIG, {
      "Content-Type": TYPES[".js"],
      "Cache-Control": "no-cache",
    });
  const file = path.resolve(ROOT, "." + rel);
  if (file !== ROOT && !file.startsWith(ROOT + path.sep)) return send(res, 403, "Forbidden");
  const local = "/" + path.relative(ROOT, file).split(path.sep).join("/");
  if (BLOCKED.some((blocked) => local === blocked || local.startsWith(blocked + "/")))
    return send(res, 404, "Not found", { "Content-Type": "text/plain" });
  serveFile(req, res, file);
}

const server = http.createServer((req, res) => {
  const pathname = new URL(req.url, "http://localhost").pathname;
  if (pathname.startsWith("/api/")) return handleApi(req, res, pathname);
  handleStatic(req, res, pathname);
});

server.listen(PORT, HOST, () => {
  console.log(`Pickled is running on http://localhost:${PORT}`);
  console.log(`Data file: ${store.FILE}`);
});
