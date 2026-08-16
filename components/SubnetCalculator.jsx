"use client";

import { useEffect, useMemo, useState } from "react";
import { Link2, Check, Download } from "lucide-react";
import { useLocalHistory, HistoryChips } from "@/lib/history";
import { useT } from "@/lib/i18n";
import { parseCidr, computeSubnet, binaryOctets, prefixForHosts } from "@/lib/subnet";

function KV({ label, value, mono = true }) {
  return (
    <div className="panel px-4 py-3">
      <div className="kv-label">{label}</div>
      <div className={`mt-1 text-sm ${mono ? "font-mono" : ""}`}>{value}</div>
    </div>
  );
}

function BinaryView({ ip, prefix, t }) {
  const octets = binaryOctets(ip, prefix);
  return (
    <div className="panel p-4 overflow-x-auto">
      <div className="kv-label mb-3">
        {t("binaryLegend")} — <span className="text-amber">{t("networkBits")}</span> ·{" "}
        <span className="text-fog">{t("hostBits")}</span>
      </div>
      <div className="flex gap-3 font-mono text-xs min-w-max" aria-label="IP address binary bits">
        {octets.map((bits, oi) => (
          <div key={oi} className="flex flex-col gap-1">
            <div className="flex gap-[3px]">
              {bits.map((b, bi) => (
                <span
                  key={bi}
                  className={`w-4 h-5 sm:w-5 sm:h-6 grid place-items-center rounded-sm border transition-colors ${
                    b.isNetwork
                      ? "bg-amber/15 border-amber/50 text-amber"
                      : "bg-ink/60 border-glassline/15 text-fog"
                  }`}
                >
                  {b.bit}
                </span>
              ))}
            </div>
            <div className="text-center text-fog">{ip.split(".")[oi]}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function SubnetCalculator() {
  const { t } = useT();
  const [input, setInput] = useState("192.168.1.10/26");
  const [hostsNeeded, setHostsNeeded] = useState("");
  const [copied, setCopied] = useState(false);
  const history = useLocalHistory("perimeter.cidr");

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("cidr");
    if (q && !parseCidr(q).error) setInput(q);
  }, []);

  const result = useMemo(() => {
    const parsed = parseCidr(input);
    if (parsed.error) return { error: parsed.error };
    return computeSubnet(parsed.ip, parsed.prefix);
  }, [input]);

  useEffect(() => {
    if (result.error) return;
    const q = new URLSearchParams(window.location.search);
    q.set("tab", "cidr");
    q.set("cidr", input.trim());
    window.history.replaceState(null, "", `?${q}`);
    const t = setTimeout(() => history.push(input.trim()), 1200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input, result.error]);

  const recommended = useMemo(() => {
    const n = Number(hostsNeeded);
    if (!hostsNeeded || !Number.isFinite(n) || n <= 0) return null;
    const p = prefixForHosts(n);
    if (p === null) return null;
    return { prefix: p, usable: 2 ** (32 - p) - 2 };
  }, [hostsNeeded]);

  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  return (
    <section className="space-y-4">
      <div className="panel p-4 space-y-3 no-print">
        <label htmlFor="cidr" className="kv-label block">
          {t("cidrLabel")}
        </label>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            id="cidr"
            className="field sm:max-w-xs"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="192.168.1.10/26"
            spellCheck={false}
          />
          <button onClick={share} className="btn-primary hover-lift flex items-center gap-2 w-fit">
            {copied ? <Check className="w-4 h-4" /> : <Link2 className="w-4 h-4" />}
            {copied ? t("copied") : t("share")}
          </button>
          {!result.error && (
            <button
              onClick={() => {
                const blob = new Blob([JSON.stringify(result, null, 2)], { type: "application/json" });
                const a = document.createElement("a");
                a.href = URL.createObjectURL(blob);
                a.download = `perimeter-subnet-${result.network.replaceAll(".", "-")}-${result.prefix}.json`;
                a.click();
                URL.revokeObjectURL(a.href);
              }}
              className="btn-ghost hover-lift flex items-center gap-2 w-fit"
            >
              <Download className="w-4 h-4" /> JSON
            </button>
          )}
        </div>
        <HistoryChips
          items={history.items}
          onPick={(v) => setInput(v)}
          onClear={history.clear}
        />
        {result.error && <p className="text-sm text-bad">{t(result.error)}</p>}
      </div>

      {!result.error && (
        <>
          <BinaryView ip={result.input} prefix={result.prefix} t={t} />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <KV label={t("kvNetwork")} value={`${result.network}/${result.prefix}`} />
            <KV label={t("kvBroadcast")} value={result.broadcast} />
            <KV label={t("kvMask")} value={result.mask} />
            <KV label={t("kvWildcard")} value={result.wildcard} />
            <KV label={t("kvFirst")} value={result.firstHost} />
            <KV label={t("kvLast")} value={result.lastHost} />
            <KV label={t("kvTotal")} value={result.totalAddresses.toLocaleString()} />
            <KV label={t("kvUsable")} value={result.usableHosts.toLocaleString()} />
            <KV label={t("kvClass")} value={`${t("classPrefix")} ${result.ipClass} · ${result.scopePrivate ? t("scopePrivate") : t("scopePublic")}`} mono={false} />
          </div>
        </>
      )}

      <div className="panel p-4 space-y-3">
        <label htmlFor="hosts" className="kv-label block">
          {t("reverseLabel")}
        </label>
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <input
            id="hosts"
            className="field sm:max-w-[160px]"
            value={hostsNeeded}
            onChange={(e) => setHostsNeeded(e.target.value.replace(/\D/g, ""))}
            placeholder={t("reverseHint")}
            inputMode="numeric"
          />
          {recommended && (
            <p className="text-sm font-mono">
              {t("recommendation")}: <span className="text-amber">/{recommended.prefix}</span>{" "}
              <span className="text-fog">
                ({recommended.usable.toLocaleString()} {t("usableSuffix")})
              </span>
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
