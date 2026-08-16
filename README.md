# Perimeter

**Network Planner and Security Analysis**

A web-based diagnostic toolkit that unifies two sides of the same discipline:
planning the boundaries of a network (CIDR & VLSM subnetting) and verifying
that those boundaries hold (security headers, TLS certificates, and DNS
records) — wrapped in a glassmorphism interface and deployable to Vercel in
one click.

---

## Why "Perimeter"?

In geometry, a *perimeter* is the line that encloses a shape. In networking,
a subnet mask is exactly that: a mathematical boundary drawn around a block
of addresses, deciding what belongs inside and what stays out. In security,
the *perimeter* is the outermost line of defense — the surface an attacker
probes first.

These are not two metaphors. They are the same concept viewed from two
directions:

- **The planner's view** — you draw the boundary. CIDR notation, subnet
  masks, and VLSM allocation are the act of partitioning address space with
  intention.
- **The analyst's view** — you test the boundary. Security headers, TLS
  certificates, and DNS configuration are how that boundary announces and
  defends itself on the public internet.

Perimeter puts both views in one tool, because you cannot secure what you
have not mapped, and a map is worthless if its borders don't hold.

## The Idea

Most online tools do one thing: a subnet calculator here, a header checker
there, a DNS lookup somewhere else. Perimeter's premise is that network
planning and security auditing belong in a single workflow:

1. **Plan** — carve an address block into subnets, visually, with instant
   feedback on allocation and waste.
2. **Inspect** — point the tool at a live URL and receive a weighted,
   graded report on its security posture.
3. **Resolve** — see how the domain presents itself to the world through
   its DNS records.
4. **Document** — export any result as JSON or a print-optimized PDF, or
   share a URL that reproduces the exact same view.

Everything that *can* run in the browser does (subnet math never leaves your
machine). Everything that *must* touch the network runs in a hardened
serverless function.

## Features

| Tool | What it does |
| --- | --- |
| **Subnet / CIDR** | Network, broadcast, host range, wildcard mask, IP class & scope, a per-octet binary visualization highlighting network vs. host bits, and reverse lookup (required hosts → recommended prefix). Runs 100% client-side. |
| **VLSM Planner** | Multi-subnet allocation from a parent block using largest-first strategy, a proportional address-space bar chart, per-subnet waste calculation, and overflow detection. |
| **Header Inspector** | Weighted grading (A+ – F) across CSP, HSTS, clickjacking protection (XFO / `frame-ancestors`), `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, COOP, and server information disclosure. Every finding ships with an explanation and a copy-pasteable fix. |
| **TLS Certificate Check** | Issuer, subject, validity window, negotiated protocol, chain trust, and days remaining — with a warning at ≤ 30 days. Folded into the security grade (15 pts). |
| **DNS Lookup** | A, AAAA, CNAME, MX, NS, and TXT records queried in parallel over DNS-over-HTTPS (Cloudflare, with automatic Google fallback). |
| **Export** | JSON export on every tool; PDF export via a dedicated print stylesheet (dark glass UI converts to a clean black-on-white report). |
| **Shareable URLs** | All tool state is encoded in query parameters — `?tab=cidr&cidr=10.0.0.0/22`, `?tab=headers&url=…`, `?tab=vlsm&base=…&subnets=Eng:60,Sales:25`, `?tab=dns&domain=…`. Opening a shared link restores and re-runs the exact view. |
| **Local History** | The last 8 inputs per tool are kept in `localStorage` as clickable chips. No backend, no accounts, nothing leaves the device. |
| **Bilingual UI** | English (default) and Bahasa Indonesia, switchable from the header and persisted locally. Audit report content (findings, fixes) stays in English as the lingua franca of security documentation. |
| **Dark & Light Themes** | Both themes are driven by a single CSS-variable token system; the choice persists and is applied before first paint (no flash). |

## Architecture

```
┌────────────────────────── Browser ──────────────────────────┐
│                                                              │
│  Subnet / CIDR ──┐                                           │
│  VLSM Planner ───┤── pure client-side math (lib/subnet.js)   │
│                  │   + shareable URL state + localStorage    │
│                                                              │
│  Header Inspector ──► POST /api/inspect ─┐                   │
│  DNS Lookup ────────► POST /api/dns ─────┤                   │
└──────────────────────────────────────────┼───────────────────┘
                                           │
                     ┌─── Vercel Serverless Functions ───┐
                     │                                    │
    /api/inspect ────┤  1. URL validation (scheme, port)  │
                     │  2. DNS resolve → private-IP block │──► target site
                     │  3. Manual redirects (max 3,       │    (GET + TLS
                     │     re-validated per hop)          │     handshake)
                     │  4. Parallel TLS cert inspection   │
                     │  5. Header analysis & grading      │
                     │     (lib/scoring.js)               │
                     │                                    │
    /api/dns ────────┤  Domain validation → DoH fan-out ──│──► cloudflare-dns.com
                     │  (6 record types in parallel,      │    dns.google (fallback)
                     │   provider fallback)               │
                     └────────────────────────────────────┘
```

Design decisions worth calling out:

- **Client-side first.** Subnet and VLSM math is pure, dependency-free
  JavaScript (`lib/subnet.js`) operating on unsigned 32-bit integers. It
  costs zero serverless invocations and works offline once loaded.
- **One scoring engine.** `lib/scoring.js` is a pure function
  `(headers, cert) → { checks, pct, grade }`, making the grading logic
  trivially unit-testable and independent of the HTTP layer.
- **Stateless by design.** There is no database. Persistence is the user's
  own browser (history, language, theme) and the URL itself (shareable state).
- **Error codes over error strings.** API routes return a machine-readable
  `code` alongside an English message; the client maps codes to the active
  UI language, keeping the server single-language and the UI bilingual.
- **Theming via CSS variables.** All colors are RGB-triplet custom
  properties consumed by Tailwind (`rgb(var(--c-x) / <alpha-value>)`), so
  the light theme is a single `html.light` override block rather than a
  parallel stylesheet.

## Security Hardening of `/api/inspect`

Accepting an arbitrary URL and fetching it server-side is a textbook SSRF
vector, so the inspect endpoint is deliberately paranoid:

- **Scheme & port allow-list** — only `http`/`https` on ports 80/443;
  credentials in URLs are rejected.
- **DNS-resolution gate** — every hostname is resolved *before* fetching,
  and every resolved address (IPv4 and IPv6) is checked against private,
  loopback, link-local, CGNAT, multicast, and reserved ranges — including
  `169.254.169.254` (cloud metadata endpoints) and IPv4-mapped IPv6 forms.
- **Manual redirect handling** — redirects are followed by hand, capped at
  3 hops, and *each hop is re-validated* against the same rules, closing
  the "public URL redirects to internal service" loophole.
- **Timeouts everywhere** — 6 s on fetches, 5 s on TLS handshakes, so a
  slow target cannot pin a function.
- **Rate limiting** — a lightweight per-IP token bucket (20 req/min for
  inspection, 30 req/min for DNS) per serverless instance.
- **Minimal trust in output** — the TLS check uses
  `rejectUnauthorized: false` solely to *read* certificates of
  misconfigured sites; trust status is reported, never assumed.

The app also practices what it preaches: `next.config.mjs` ships HSTS,
`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, and
`Permissions-Policy` on every response — scan your own deployment and it
should grade well.

## Grading Model

| Check | Weight | Notes |
| --- | ---: | --- |
| Content-Security-Policy | 25 | Penalties for `unsafe-inline`, `unsafe-eval`, wildcard `default-src` |
| Strict-Transport-Security | 20 | Penalties for short `max-age`, missing `includeSubDomains` |
| TLS Certificate | 15 | Fail if expired/untrusted, warn at ≤ 30 days remaining |
| Clickjacking protection | 15 | `frame-ancestors` (preferred) or valid `X-Frame-Options` |
| X-Content-Type-Options | 10 | `nosniff` required |
| Referrer-Policy | 10 | Strict policies score full marks |
| Permissions-Policy | 10 | Presence-based |
| Cross-Origin-Opener-Policy | 5 | Presence-based |
| Information disclosure | 5 | `Server`, `X-Powered-By` leakage penalized |

Grade bands: **A+** ≥ 90 % · **A** ≥ 80 % · **B** ≥ 65 % · **C** ≥ 50 % ·
**D** ≥ 35 % · **F** below.

## Tech Stack

- **Next.js 14 (App Router)** — static client pages + Node.js-runtime API
  routes in one codebase.
- **Tailwind CSS 3** — the glassmorphism system lives in a small set of
  composable classes (`.panel`, `.field`, `.btn-primary`, `.chip`) built on
  iOS-grade `backdrop-filter: blur(28px) saturate(180%)` translucency over a
  navy/teal/crimson palette (`#132440`, `#16476A`, `#3B9797`, `#BF092F`).
- **Animated backdrop** — a slowly drifting coordinate grid, a rotating
  radar sweep, and blinking "node" beacons, all pure CSS and fully disabled
  under `prefers-reduced-motion`.
- **Lucide Icons** — consistent, tree-shakeable iconography.
- **Zero runtime dependencies beyond React** for all core logic — subnet
  math, scoring, and DoH parsing are hand-rolled and dependency-free.
- **Vercel Serverless Functions** (Node.js runtime) for anything requiring
  `dns`, `net`, or `tls`.

## Project Structure

```
perimeter/
├── app/
│   ├── api/
│   │   ├── inspect/route.js   # SSRF-hardened fetch + TLS cert + grading
│   │   └── dns/route.js       # DoH fan-out (Cloudflare → Google fallback)
│   ├── globals.css            # glass design tokens + print stylesheet
│   ├── layout.jsx             # fonts (Space Grotesk / IBM Plex Mono), metadata
│   └── page.jsx               # tab shell, ?tab= URL sync
├── components/
│   ├── SubnetCalculator.jsx   # CIDR tool + binary visualization
│   ├── VlsmPlanner.jsx        # multi-subnet allocation + bar chart
│   ├── HeaderInspector.jsx    # grade card, cert card, findings, exports
│   └── DnsLookup.jsx          # record tables per type
├── lib/
│   ├── subnet.js              # pure IPv4 math (32-bit unsigned)
│   ├── scoring.js             # pure grading engine
│   ├── i18n.jsx               # EN/ID dictionary + context provider
│   └── history.jsx            # localStorage hook + HistoryChips UI
├── next.config.mjs            # security headers for the app itself
└── tailwind.config.js         # palette & typography tokens
```

## Getting Started

### Local development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Production build

```bash
npm run build
npm start
```

### Deploy to Vercel

1. Push this repository to GitHub.
2. In the Vercel dashboard: **Add New → Project → Import** your repository.
3. Vercel auto-detects Next.js — click **Deploy**. No environment variables
   or extra configuration required.

> **Note:** the DNS Lookup and TLS checks require outbound network access,
> which Vercel functions have by default. If you self-host behind an egress
> proxy, allow `cloudflare-dns.com` and `dns.google`.

## Responsible Use

The Header Inspector and DNS Lookup are intended for sites you own or that
are publicly reachable. The API refuses private and internal targets by
design, and all subnet calculations never leave your browser.

## License

MIT — use it, learn from it, build on it.
