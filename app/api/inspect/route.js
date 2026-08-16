import { promises as dns } from "dns";
import { isIP } from "net";
import tls from "tls";
import { analyzeHeaders } from "@/lib/scoring";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_REDIRECTS = 3;
const TIMEOUT_MS = 6000;

// Very small in-memory rate limiter (per serverless instance).
const bucket = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const rec = bucket.get(ip) || { count: 0, ts: now };
  if (now - rec.ts > 60_000) { rec.count = 0; rec.ts = now; }
  rec.count += 1;
  bucket.set(ip, rec);
  return rec.count > 20; // 20 req/min per IP per instance
}

function isPrivateIPv4(ip) {
  const p = ip.split(".").map(Number);
  const [a, b] = p;
  return (
    a === 0 || a === 10 || a === 127 ||
    (a === 100 && b >= 64 && b <= 127) || // CGNAT
    (a === 169 && b === 254) ||           // link-local + cloud metadata
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224                               // multicast/reserved
  );
}

function isPrivateIPv6(ip) {
  const low = ip.toLowerCase();
  return (
    low === "::" || low === "::1" ||
    low.startsWith("fe80") || low.startsWith("fc") || low.startsWith("fd") ||
    low.startsWith("::ffff:") // v4-mapped — reject outright, re-resolve as v4 instead
  );
}

async function assertSafeHost(hostname) {
  const bare = hostname.replace(/^\[|\]$/g, "");
  if (isIP(bare) === 4) {
    if (isPrivateIPv4(bare)) throw new Error("PRIVATE");
    return;
  }
  if (isIP(bare) === 6) {
    if (isPrivateIPv6(bare)) throw new Error("PRIVATE");
    return;
  }
  if (/^(localhost|.*\.local|.*\.internal)$/i.test(bare)) throw new Error("PRIVATE");
  const results = await dns.lookup(bare, { all: true, verbatim: true });
  if (!results.length) throw new Error("NXDOMAIN");
  for (const r of results) {
    if (r.family === 4 && isPrivateIPv4(r.address)) throw new Error("PRIVATE");
    if (r.family === 6 && isPrivateIPv6(r.address)) throw new Error("PRIVATE");
  }
}

function validateUrl(raw) {
  const scheme = raw.match(/^([a-z][a-z0-9+.-]*):\/\//i);
  if (scheme && !/^https?$/i.test(scheme[1])) throw new Error("BAD_SCHEME");
  let url;
  try {
    url = new URL(scheme ? raw : `https://${raw}`);
  } catch {
    throw new Error("BAD_URL");
  }
  if (!/^https?:$/.test(url.protocol)) throw new Error("BAD_SCHEME");
  if (url.username || url.password) throw new Error("BAD_URL");
  if (url.port && !["80", "443", ""].includes(url.port)) throw new Error("BAD_PORT");
  return url;
}

async function safeFetch(url) {
  let current = url;
  const chain = [];
  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    await assertSafeHost(current.hostname);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    let res;
    try {
      res = await fetch(current.href, {
        method: "GET",
        redirect: "manual",
        signal: ctrl.signal,
        headers: { "user-agent": "Perimeter-Inspector/1.0 (+security header audit)" },
      });
    } finally {
      clearTimeout(timer);
    }
    chain.push({ url: current.href, status: res.status });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc) return { res, chain };
      current = new URL(loc, current);
      if (!/^https?:$/.test(current.protocol)) throw new Error("BAD_SCHEME");
      continue;
    }
    return { res, chain };
  }
  throw new Error("TOO_MANY_REDIRECTS");
}

// Inspect the TLS certificate of an already-SSRF-validated hostname.
function getCertificate(hostname) {
  return new Promise((resolve) => {
    let settled = false;
    const done = (v) => { if (!settled) { settled = true; resolve(v); } };
    const socket = tls.connect(
      { host: hostname, port: 443, servername: hostname, rejectUnauthorized: false },
      () => {
        try {
          const c = socket.getPeerCertificate();
          if (!c || !c.valid_to) return done(null);
          const validTo = new Date(c.valid_to);
          const validFrom = new Date(c.valid_from);
          const daysLeft = Math.floor((validTo - Date.now()) / 86_400_000);
          done({
            subject: c.subject?.CN || hostname,
            issuer: [c.issuer?.O, c.issuer?.CN].filter(Boolean).join(" — ") || "Unknown",
            validFrom: validFrom.toISOString(),
            validTo: validTo.toISOString(),
            daysLeft,
            protocol: socket.getProtocol(),
            authorized: socket.authorized,
            authError: socket.authorized ? null : socket.authorizationError,
            san: (c.subjectaltname || "").replace(/DNS:/g, "").split(", ").slice(0, 6),
          });
        } catch {
          done(null);
        } finally {
          socket.end();
        }
      }
    );
    socket.setTimeout(5000, () => { socket.destroy(); done(null); });
    socket.on("error", () => done(null));
  });
}

const ERR_MSG = {
  BAD_URL: "Invalid URL. Example: https://example.com",
  BAD_SCHEME: "Only http and https are supported.",
  BAD_PORT: "Only standard ports 80/443 are allowed.",
  PRIVATE: "Target resolves to a private/internal address and was blocked (anti-SSRF).",
  NXDOMAIN: "Domain could not be resolved.",
  TOO_MANY_REDIRECTS: "Too many redirects (maximum 3).",
};

export async function POST(request) {
  const clientIp = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (rateLimited(clientIp)) {
    return Response.json({ code: "RATE_LIMIT", error: "Too many requests. Please try again shortly." }, { status: 429 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ code: "BAD_BODY", error: "Request body must be JSON." }, { status: 400 });
  }

  try {
    const url = validateUrl(String(body.url || ""));
    const [{ res, chain }, cert] = await Promise.all([
      safeFetch(url),
      url.protocol === "https:" ? getCertificate(url.hostname) : Promise.resolve(null),
    ]);
    const headers = {};
    res.headers.forEach((v, k) => { headers[k] = v; });
    const report = analyzeHeaders(headers, cert);
    return Response.json({
      finalUrl: chain[chain.length - 1].url,
      status: res.status,
      redirects: chain,
      headers,
      cert,
      scannedAt: new Date().toISOString(),
      ...report,
    });
  } catch (e) {
    if (e.name === "AbortError") {
      return Response.json({ code: "TIMEOUT", error: "Target did not respond within 6 seconds (timeout)." }, { status: 504 });
    }
    const msg = ERR_MSG[e.message];
    if (msg) return Response.json({ code: e.message, error: msg }, { status: 400 });
    return Response.json({ code: "FETCH_FAIL", error: "Could not reach the target. Make sure the URL is publicly accessible." }, { status: 502 });
  }
}
