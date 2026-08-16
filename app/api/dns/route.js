export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TYPES = ["A", "AAAA", "CNAME", "MX", "NS", "TXT"];
const TIMEOUT_MS = 6000;

const bucket = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const rec = bucket.get(ip) || { count: 0, ts: now };
  if (now - rec.ts > 60_000) { rec.count = 0; rec.ts = now; }
  rec.count += 1;
  bucket.set(ip, rec);
  return rec.count > 30;
}

const RR_NAMES = { 1: "A", 5: "CNAME", 15: "MX", 16: "TXT", 2: "NS", 28: "AAAA" };

function validDomain(d) {
  return (
    d.length <= 253 &&
    /^(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))+$/i.test(d)
  );
}

async function dohQuery(domain, type) {
  const providers = [
    `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=${type}`,
    `https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=${type}`,
  ];
  for (const url of providers) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(url, {
        headers: { accept: "application/dns-json" },
        signal: ctrl.signal,
      });
      if (!res.ok) continue;
      const data = await res.json();
      return (data.Answer || []).map((a) => ({
        name: a.name,
        type: RR_NAMES[a.type] || String(a.type),
        ttl: a.TTL,
        data: a.data,
      }));
    } catch {
      // try next provider
    } finally {
      clearTimeout(timer);
    }
  }
  return { error: true };
}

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

  const domain = String(body.domain || "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "");

  if (!validDomain(domain)) {
    return Response.json({ code: "BAD_DOMAIN", error: "Invalid domain name. Example: example.com" }, { status: 400 });
  }

  const results = await Promise.all(TYPES.map((t) => dohQuery(domain, t)));
  const records = {};
  let anySuccess = false;
  TYPES.forEach((t, i) => {
    if (Array.isArray(results[i])) {
      records[t] = results[i];
      anySuccess = true;
    } else {
      records[t] = [];
    }
  });

  if (!anySuccess) {
    return Response.json({ code: "DNS_FAIL", error: "DNS resolvers could not be reached. Please try again." }, { status: 502 });
  }

  return Response.json({ domain, records, queriedAt: new Date().toISOString() });
}
