"use client";

import { useEffect, useState } from "react";
import { Globe, Loader2, Download, Link2, Check } from "lucide-react";
import { useLocalHistory, HistoryChips } from "@/lib/history";
import { useT, apiError } from "@/lib/i18n";

const TYPE_COLORS = {
  A: "text-amber",
  AAAA: "text-cyanix",
  CNAME: "text-ok",
  MX: "text-bad",
  NS: "text-warn",
  TXT: "text-fog",
};

export default function DnsLookup() {
  const { t } = useT();
  const [domain, setDomain] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(false);
  const history = useLocalHistory("perimeter.dns");

  const lookup = async (d) => {
    const target = (d ?? domain).trim();
    if (!target || loading) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/dns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain: target }),
      });
      const data = await res.json();
      if (!res.ok) setError(apiError(t, data));
      else {
        setResult(data);
        history.push(data.domain);
        const q = new URLSearchParams(window.location.search);
        q.set("tab", "dns");
        q.set("domain", data.domain);
        window.history.replaceState(null, "", `?${q}`);
      }
    } catch {
      setError(t("NETWORK_FAIL"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("domain");
    if (q) {
      setDomain(q);
      lookup(q);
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
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `perimeter-dns-${result.domain}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const nonEmpty = result
    ? Object.entries(result.records).filter(([, v]) => v.length > 0)
    : [];

  return (
    <section className="space-y-4">
      <div className="panel p-4 space-y-3 no-print">
        <label htmlFor="domain" className="kv-label block">{t("domainLabel")}</label>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            id="domain"
            className="field"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && lookup()}
            placeholder="example.com"
            spellCheck={false}
          />
          <button onClick={() => lookup()} disabled={loading} className="btn-primary hover-lift flex items-center gap-2 w-fit">
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Globe className="w-4 h-4" />}
            {loading ? t("querying") : t("lookup")}
          </button>
        </div>
        <HistoryChips
          items={history.items}
          onPick={(v) => { setDomain(v); lookup(v); }}
          onClear={history.clear}
        />
        {error && <p className="text-sm text-bad">{error}</p>}
      </div>

      {result && (
        <>
          <div className="panel p-4 flex flex-wrap items-center gap-3">
            <div className="min-w-0">
              <div className="kv-label">{t("dohResult")}</div>
              <div className="font-mono text-sm mt-1">{result.domain}</div>
            </div>
            <div className="ml-auto flex gap-2 no-print">
              <button onClick={share} className="btn-ghost hover-lift flex items-center gap-2">
                {copied ? <Check className="w-4 h-4" /> : <Link2 className="w-4 h-4" />}
                {copied ? t("copied") : t("share")}
              </button>
              <button onClick={exportJson} className="btn-ghost hover-lift flex items-center gap-2">
                <Download className="w-4 h-4" /> JSON
              </button>
            </div>
          </div>

          {nonEmpty.length === 0 && (
            <p className="text-sm text-fog px-1">
              {t("noRecords")}
            </p>
          )}

          {nonEmpty.map(([type, rows]) => (
            <div key={type} className="panel overflow-hidden">
              <div className="px-4 py-3 border-b border-glassline/10 flex items-center gap-3">
                <span className={`font-mono font-semibold text-sm ${TYPE_COLORS[type]}`}>{type}</span>
                <span className="text-xs text-fog">{rows.length} {t("records")}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm font-mono">
                  <thead>
                    <tr className="text-left text-fog border-b border-glassline/10">
                      <th className="px-4 py-2 font-medium">{t("thName")}</th>
                      <th className="px-4 py-2 font-medium">{t("thTtl")}</th>
                      <th className="px-4 py-2 font-medium">{t("thData")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r, i) => (
                      <tr key={i} className="border-b border-glassline/5 last:border-0 align-top">
                        <td className="px-4 py-2 whitespace-nowrap">{r.name}</td>
                        <td className="px-4 py-2 text-fog">{r.ttl}s</td>
                        <td className="px-4 py-2 break-all">{r.data}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </>
      )}
    </section>
  );
}
