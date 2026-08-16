// Security header analysis & grading.
// Each check returns: { key, name, present, score (0..weight), weight, status, detail, fix }
// status: "pass" | "warn" | "fail"

function check(key, name, weight, present, score, status, detail, fix) {
  return { key, name, weight, present, score, status, detail, fix };
}

export function analyzeHeaders(headers, cert = null) {
  const h = {};
  for (const [k, v] of Object.entries(headers)) h[k.toLowerCase()] = v;

  const checks = [];

  // --- Content-Security-Policy (weight 25)
  {
    const csp = h["content-security-policy"];
    if (!csp) {
      checks.push(
        check("csp", "Content-Security-Policy", 25, false, 0, "fail",
          "Header not found. Without a CSP, the browser has no guardrails against XSS and content injection.",
          "Content-Security-Policy: default-src 'self'; frame-ancestors 'none'")
      );
    } else {
      const low = csp.toLowerCase();
      const hasUnsafeInline = low.includes("'unsafe-inline'");
      const hasUnsafeEval = low.includes("'unsafe-eval'");
      const hasWildcardDefault = /default-src[^;]*\*/.test(low);
      let score = 25;
      let status = "pass";
      const notes = [];
      if (hasUnsafeInline) { score -= 10; notes.push("contains 'unsafe-inline'"); }
      if (hasUnsafeEval) { score -= 8; notes.push("contains 'unsafe-eval'"); }
      if (hasWildcardDefault) { score -= 7; notes.push("default-src uses a wildcard *"); }
      if (notes.length) status = score >= 15 ? "warn" : "fail";
      checks.push(
        check("csp", "Content-Security-Policy", 25, true, Math.max(score, 3), status,
          notes.length ? `CSP is present, but it ${notes.join(", ")} — this weakens XSS protection.` : "CSP is present without common risky directives.",
          notes.length ? "Remove 'unsafe-inline'/'unsafe-eval'; use nonces or hashes for inline scripts." : null)
      );
    }
  }

  // --- Strict-Transport-Security (weight 20)
  {
    const hsts = h["strict-transport-security"];
    if (!hsts) {
      checks.push(
        check("hsts", "Strict-Transport-Security", 20, false, 0, "fail",
          "Header not found. A user's first connection can be downgraded to HTTP (SSL stripping).",
          "Strict-Transport-Security: max-age=31536000; includeSubDomains; preload")
      );
    } else {
      const maxAge = Number((hsts.match(/max-age=(\d+)/i) || [])[1] || 0);
      const subs = /includesubdomains/i.test(hsts);
      let score = 20;
      let status = "pass";
      const notes = [];
      if (maxAge < 15552000) { score -= 8; notes.push(`short max-age (${maxAge}s, recommended ≥ 15552000)`); }
      if (!subs) { score -= 4; notes.push("missing includeSubDomains"); }
      if (notes.length) status = "warn";
      checks.push(
        check("hsts", "Strict-Transport-Security", 20, true, score, status,
          notes.length ? `HSTS is present, but has ${notes.join(", ")}.` : `HSTS is set with max-age ${maxAge}s.`,
          notes.length ? "Strict-Transport-Security: max-age=31536000; includeSubDomains" : null)
      );
    }
  }

  // --- Clickjacking: X-Frame-Options or CSP frame-ancestors (weight 15)
  {
    const xfo = h["x-frame-options"];
    const csp = (h["content-security-policy"] || "").toLowerCase();
    const viaCsp = csp.includes("frame-ancestors");
    if (viaCsp) {
      checks.push(check("frame", "Clickjacking protection", 15, true, 15, "pass",
        "Protected via the frame-ancestors directive in CSP (the modern, recommended way).", null));
    } else if (xfo) {
      const ok = /^(deny|sameorigin)$/i.test(xfo.trim());
      checks.push(check("frame", "X-Frame-Options", 15, true, ok ? 13 : 6, ok ? "pass" : "warn",
        ok ? `X-Frame-Options: ${xfo}.` : `Value "${xfo}" is non-standard; modern browsers may ignore it.`,
        "Prefer: Content-Security-Policy: frame-ancestors 'none'"));
    } else {
      checks.push(check("frame", "Clickjacking protection", 15, false, 0, "fail",
        "Neither X-Frame-Options nor frame-ancestors is set. The page can be embedded in third-party iframes (clickjacking).",
        "Content-Security-Policy: frame-ancestors 'none'  (atau X-Frame-Options: DENY)"));
    }
  }

  // --- X-Content-Type-Options (weight 10)
  {
    const v = h["x-content-type-options"];
    const ok = v && v.toLowerCase().includes("nosniff");
    checks.push(check("xcto", "X-Content-Type-Options", 10, !!v, ok ? 10 : 0, ok ? "pass" : "fail",
      ok ? "nosniff is active — the browser will not guess MIME types." : "Without nosniff, browsers may misinterpret files as scripts.",
      ok ? null : "X-Content-Type-Options: nosniff"));
  }

  // --- Referrer-Policy (weight 10)
  {
    const v = h["referrer-policy"];
    const strong = v && /(no-referrer|strict-origin|same-origin)/i.test(v);
    checks.push(check("referrer", "Referrer-Policy", 10, !!v, strong ? 10 : v ? 6 : 0,
      strong ? "pass" : v ? "warn" : "fail",
      v ? `Referrer-Policy: ${v}.` : "Without this header, full URLs (including path & query) can leak to other sites.",
      strong ? null : "Referrer-Policy: strict-origin-when-cross-origin"));
  }

  // --- Permissions-Policy (weight 10)
  {
    const v = h["permissions-policy"];
    checks.push(check("permissions", "Permissions-Policy", 10, !!v, v ? 10 : 0, v ? "pass" : "warn",
      v ? "Browser feature access (camera, microphone, geolocation) is explicitly restricted." : "No explicit restriction of browser features.",
      v ? null : "Permissions-Policy: camera=(), microphone=(), geolocation=()"));
  }

  // --- Cross-Origin-Opener-Policy (weight 5)
  {
    const v = h["cross-origin-opener-policy"];
    checks.push(check("coop", "Cross-Origin-Opener-Policy", 5, !!v, v ? 5 : 0, v ? "pass" : "warn",
      v ? `COOP: ${v} — isolates the window from cross-origin openers.` : "Without COOP, cross-origin pages can hold a reference to this window.",
      v ? null : "Cross-Origin-Opener-Policy: same-origin"));
  }

  // --- Information leakage (weight 5, informational)
  {
    const leaks = ["server", "x-powered-by", "x-aspnet-version"]
      .filter((k) => h[k])
      .map((k) => `${k}: ${h[k]}`);
    checks.push(check("leak", "Information disclosure", 5, leaks.length > 0,
      leaks.length ? 1 : 5, leaks.length ? "warn" : "pass",
      leaks.length ? `Headers disclose stack information: ${leaks.join(" · ")}.` : "No headers disclose server/framework details.",
      leaks.length ? "Hide/remove the Server and X-Powered-By headers in your server configuration." : null));
  }

  // --- TLS Certificate (weight 15)
  {
    if (!cert) {
      checks.push(check("cert", "TLS Certificate", 15, false, 0, "fail",
        "The TLS certificate could not be inspected (HTTPS connection failed or the target is HTTP-only).",
        "Serve the site over HTTPS with a valid certificate (e.g. via Let's Encrypt)."));
    } else if (!cert.authorized) {
      checks.push(check("cert", "TLS Certificate", 15, true, 3, "fail",
        `Certificate is not trusted: ${cert.authError || "chain verification failed"}. Issuer: ${cert.issuer}.`,
        "Fix the certificate chain (fullchain) or renew the certificate from a trusted CA."));
    } else if (cert.daysLeft < 0) {
      checks.push(check("cert", "TLS Certificate", 15, true, 2, "fail",
        `Certificate expired ${Math.abs(cert.daysLeft)} days ago (${cert.issuer}).`,
        "Renew the certificate immediately — enable auto-renewal."));
    } else if (cert.daysLeft <= 30) {
      checks.push(check("cert", "TLS Certificate", 15, true, 9, "warn",
        `Certificate is valid but expires in ${cert.daysLeft} days (issuer: ${cert.issuer}, ${cert.protocol}).`,
        "Schedule a renewal before it expires."));
    } else {
      checks.push(check("cert", "TLS Certificate", 15, true, 15, "pass",
        `Valid for ${cert.daysLeft} more days · issuer: ${cert.issuer} · ${cert.protocol}.`, null));
    }
  }

  const totalWeight = checks.reduce((s, c) => s + c.weight, 0);
  const totalScore = checks.reduce((s, c) => s + c.score, 0);
  const pct = Math.round((totalScore / totalWeight) * 100);

  let grade;
  if (pct >= 90) grade = "A+";
  else if (pct >= 80) grade = "A";
  else if (pct >= 65) grade = "B";
  else if (pct >= 50) grade = "C";
  else if (pct >= 35) grade = "D";
  else grade = "F";

  return { checks, pct, grade };
}
