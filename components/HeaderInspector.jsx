"use client";

import { useEffect, useState } from "react";
import {
  ShieldCheck, ShieldAlert, ShieldX, Loader2,
  Download, Printer, Link2, Check, Lock,
} from "lucide-react";
import { useLocalHistory, HistoryChips } from "@/lib/history";
import { useT, apiError } from "@/lib/i18n";

const GRADE_COLOR = {
  "A+": "text-ok border-ok/50",
  A: "text-ok border-ok/50",
  B: "text-cyanix border-cyanix/50",
  C: "text-warn border-warn/50",
  D: "text-warn border-warn/50",
  F: "text-bad border-bad/50",
};

const STATUS_ICON = {
  pass: <ShieldCheck className="w-4 h-4 text-ok shrink-0" aria-label="Pass" />,
  warn: <ShieldAlert className="w-4 h-4 text-warn shrink-0" aria-label="Warning" />,
  fail: <ShieldX className="w-4 h-4 text-bad shrink-0" aria-label="Fail" />,
};

function fmtDate(iso, lang) {
  return new Date(iso).toLocaleDateString(lang === "id" ? "id-ID" : "en-US", {
    day: "numeric", month: "short", year: "numeric",
  });
}

export default function HeaderInspector() {
  const { t, lang } = useT();
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [report, setReport] = useState(null);
  const [copied, setCopied] = useState(false);
  const history = useLocalHistory("perimeter.scan");

  const scan = async (target) => {
    const t = (target ?? url).trim();
    if (!t || loading) return;
    setLoading(true);
    setError(null);
    setReport(null);
    try {
      const res = await fetch("/api/inspect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: t }),
      });
      const data = await res.json();
      if (!res.ok) setError(apiError(t, data));
      else {
        setReport(data);
        history.push(t);
        const q = new URLSearchParams(window.location.search);
        q.set("tab", "headers");
        q.set("url", t);
        window.history.replaceState(null, "", `?${q}`);
      }
    } catch {
      setError(t("NETWORK_FAIL"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("url");
    if (q) {
      setUrl(q);
      scan(q);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "perimeter-report.json";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const cert = report?.cert;

  return (
    <section className="space-y-4">
      <div className="panel p-4 space-y-3 no-print">
        <label htmlFor="target" className="kv-label block">{t("urlLabel")}</label>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            id="target"
            className="field"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && scan()}
            placeholder="https://example.com"
            spellCheck={false}
          />
          <button onClick={() => scan()} disabled={loading} className="btn-primary hover-lift flex items-center gap-2 w-fit">
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
            {loading ? t("scanning") : t("scan")}
          </button>
        </div>
        <HistoryChips
          items={history.items}
          onPick={(v) => { setUrl(v); scan(v); }}
          onClear={history.clear}
        />
        {error && <p className="text-sm text-bad">{error}</p>}
      </div>

      {report && (
        <>
          <div className="panel p-5 flex flex-col sm:flex-row items-start sm:items-center gap-5">
            <div
              className={`w-20 h-20 grid place-items-center rounded-2xl border-2 bg-ink/60 font-display text-3xl font-bold pop-in ${GRADE_COLOR[report.grade]}`}
              aria-label={`Grade ${report.grade}`}
            >
              {report.grade}
            </div>
            <div className="flex-1 min-w-0">
              <div className="kv-label">{t("securityScore")}</div>
              <div className="font-mono text-sm mt-1 break-all">{report.finalUrl}</div>
              <div className="mt-2 h-2 rounded-full bg-ink/60 border border-glassline/10 overflow-hidden max-w-sm">
                <div
                  className="h-full bg-gradient-to-r from-amber to-cyanix bar-fill"
                  style={{ width: `${report.pct}%` }}
                  role="progressbar"
                  aria-valuenow={report.pct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                />
              </div>
              <p className="text-xs font-mono text-fog mt-1">
                {report.pct}/100 · HTTP {report.status}
                {report.redirects.length > 1 && ` · ${report.redirects.length - 1} ${t("redirect")}`}
                {report.scannedAt && ` · ${fmtDate(report.scannedAt, lang)}`}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 no-print">
              <button onClick={share} className="btn-ghost hover-lift flex items-center gap-2">
                {copied ? <Check className="w-4 h-4" /> : <Link2 className="w-4 h-4" />}
                {copied ? t("copied") : t("share")}
              </button>
              <button onClick={exportJson} className="btn-ghost hover-lift flex items-center gap-2">
                <Download className="w-4 h-4" /> JSON
              </button>
              <button onClick={() => window.print()} className="btn-ghost hover-lift flex items-center gap-2">
                <Printer className="w-4 h-4" /> PDF
              </button>
            </div>
          </div>

          {cert && (
            <div className="panel p-4">
              <div className="flex items-center gap-2 mb-3">
                <Lock className="w-4 h-4 text-cyanix" aria-hidden />
                <span className="font-display font-medium text-sm">{t("certTitle")}</span>
                {cert.daysLeft >= 0 && cert.daysLeft <= 30 && (
                  <span className="ml-auto text-xs font-mono text-warn">
                    ⚠ {t("certExpireSoon", cert.daysLeft)}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
                <div className="panel-inner px-3 py-2">
                  <div className="kv-label">{t("certSubject")}</div>
                  <div className="font-mono mt-1 break-all">{cert.subject}</div>
                </div>
                <div className="panel-inner px-3 py-2">
                  <div className="kv-label">{t("certIssuer")}</div>
                  <div className="font-mono mt-1 break-all">{cert.issuer}</div>
                </div>
                <div className="panel-inner px-3 py-2">
                  <div className="kv-label">{t("certValidity")}</div>
                  <div className="font-mono mt-1">
                    {fmtDate(cert.validFrom, lang)} – {fmtDate(cert.validTo, lang)}
                  </div>
                </div>
                <div className="panel-inner px-3 py-2">
                  <div className="kv-label">{t("certProto")}</div>
                  <div className="font-mono mt-1">
                    {cert.protocol} ·{" "}
                    <span className={cert.daysLeft < 0 ? "text-bad" : cert.daysLeft <= 30 ? "text-warn" : "text-ok"}>
                      {cert.daysLeft < 0 ? t("certExpired") : `${cert.daysLeft} ${t("days")}`}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          <ul className="space-y-2">
            {report.checks.map((c) => (
              <li key={c.key} className="panel p-4">
                <div className="flex items-center gap-2">
                  {STATUS_ICON[c.status]}
                  <span className="font-display font-medium text-sm">{c.name}</span>
                  <span className="ml-auto font-mono text-xs text-fog">
                    {c.score}/{c.weight}
                  </span>
                </div>
                <p className="text-sm text-fog mt-2 leading-relaxed">{c.detail}</p>
                {c.fix && (
                  <pre className="mt-2 panel-inner px-3 py-2 font-mono text-xs text-cyanix overflow-x-auto">
                    {c.fix}
                  </pre>
                )}
              </li>
            ))}
          </ul>

          <details className="panel p-4">
            <summary className="cursor-pointer kv-label no-print">{t("rawHeaders")}</summary>
            <pre className="mt-3 font-mono text-xs text-fog overflow-x-auto leading-relaxed">
              {Object.entries(report.headers)
                .map(([k, v]) => `${k}: ${v}`)
                .join("\n")}
            </pre>
          </details>
        </>
      )}
    </section>
  );
}
