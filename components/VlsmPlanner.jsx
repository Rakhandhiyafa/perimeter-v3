"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, Trash2, Link2, Check, Download, Printer } from "lucide-react";
import { parseCidr, planVlsm } from "@/lib/subnet";
import { useT } from "@/lib/i18n";

const COLORS = ["#3B9797", "#BF092F", "#5C93C4", "#7CC4C4", "#33628C", "#D9587A"];

export default function VlsmPlanner() {
  const { t } = useT();
  const [base, setBase] = useState("192.168.0.0/24");
  const [demands, setDemands] = useState([
    { name: "Engineering", hosts: 60 },
    { name: "Sales", hosts: 25 },
    { name: "Servers", hosts: 10 },
  ]);
  const [copied, setCopied] = useState(false);

  // read shared state from URL on mount: ?base=..&subnets=Name:60,Name2:25
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const b = q.get("base");
    const subs = q.get("subnets");
    if (b) setBase(b);
    if (subs) {
      const parsed = subs.split(",").map((pair) => {
        const [name, hosts] = pair.split(":");
        return { name: decodeURIComponent(name || ""), hosts: hosts || "" };
      }).filter((d) => d.name);
      if (parsed.length) setDemands(parsed);
    }
  }, []);

  const share = async () => {
    const q = new URLSearchParams(window.location.search);
    q.set("tab", "vlsm");
    q.set("base", base.trim());
    q.set("subnets", demands
      .filter((d) => d.name.trim() && Number(d.hosts) > 0)
      .map((d) => `${encodeURIComponent(d.name.trim())}:${d.hosts}`)
      .join(","));
    window.history.replaceState(null, "", `?${q}`);
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  const plan = useMemo(() => {
    const parsed = parseCidr(base);
    if (parsed.error) return { error: parsed.error };
    const valid = demands.filter((d) => d.name.trim() && Number(d.hosts) > 0);
    if (!valid.length) return { error: "ERR_NO_SUBNETS" };
    return planVlsm(parsed.ip, parsed.prefix, valid.map((d) => ({ ...d, hosts: Number(d.hosts) })));
  }, [base, demands]);

  const update = (i, key, val) =>
    setDemands((d) => d.map((row, idx) => (idx === i ? { ...row, [key]: val } : row)));

  return (
    <section className="space-y-4">
      <div className="panel p-4 space-y-4 no-print">
        <div>
          <label htmlFor="base" className="kv-label block mb-2">{t("baseLabel")}</label>
          <input
            id="base"
            className="field sm:max-w-xs"
            value={base}
            onChange={(e) => setBase(e.target.value)}
            spellCheck={false}
          />
        </div>

        <div className="space-y-2">
          <div className="kv-label">{t("demandsLabel")}</div>
          {demands.map((d, i) => (
            <div key={i} className="flex flex-col sm:flex-row gap-2">
              <input
                className="field sm:max-w-xs"
                value={d.name}
                onChange={(e) => update(i, "name", e.target.value)}
                placeholder={t("subnetName")}
                aria-label={`${t("subnetName")} ${i + 1}`}
              />
              <input
                className="field sm:max-w-[140px]"
                value={d.hosts}
                onChange={(e) => update(i, "hosts", e.target.value.replace(/\D/g, ""))}
                placeholder={t("hosts")}
                inputMode="numeric"
                aria-label={`${t("hosts")} ${i + 1}`}
              />
              <button
                onClick={() => setDemands((x) => x.filter((_, idx) => idx !== i))}
                className="tab text-bad w-fit"
                aria-label={`${t("removeSubnet")} ${d.name || i + 1}`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setDemands((d) => [...d, { name: "", hosts: "" }])}
              className="btn-primary hover-lift flex items-center gap-2"
            >
              <Plus className="w-4 h-4" /> {t("addSubnet")}
            </button>
            <button onClick={share} className="btn-ghost hover-lift flex items-center gap-2">
              {copied ? <Check className="w-4 h-4" /> : <Link2 className="w-4 h-4" />}
              {copied ? t("copied") : t("share")}
            </button>
            {!plan.error && (
              <>
                <button
                  onClick={() => {
                    const blob = new Blob([JSON.stringify(plan, null, 2)], { type: "application/json" });
                    const a = document.createElement("a");
                    a.href = URL.createObjectURL(blob);
                    a.download = "perimeter-vlsm-plan.json";
                    a.click();
                    URL.revokeObjectURL(a.href);
                  }}
                  className="btn-ghost hover-lift flex items-center gap-2"
                >
                  <Download className="w-4 h-4" /> JSON
                </button>
                <button onClick={() => window.print()} className="btn-ghost hover-lift flex items-center gap-2">
                  <Printer className="w-4 h-4" /> PDF
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {plan.error ? (
        <p className="text-sm text-bad px-1">{t(plan.error)}</p>
      ) : (
        <>
          <div className="panel p-4">
            <div className="kv-label mb-3">
              {t("allocTitle")} — {plan.baseNetwork}/{plan.basePrefix} (
              {plan.totalBase.toLocaleString()} {t("addresses")})
            </div>
            <div
              className="flex h-8 rounded-md overflow-hidden border border-glassline/15"
              role="img"
              aria-label="Address space allocation chart"
            >
              {plan.rows.filter((r) => r.subnet).map((r, i) => (
                <div
                  key={i}
                  title={`${r.name}: ${r.subnet.network}/${r.prefix}`}
                  style={{
                    width: `${(r.size / plan.totalBase) * 100}%`,
                    background: COLORS[i % COLORS.length],
                  }}
                  className="min-w-[6px] bar-fill"
                />
              ))}
              {plan.free > 0 && (
                <div
                  style={{ width: `${(plan.free / plan.totalBase) * 100}%` }}
                  className="bg-ink/70"
                  title={`${t("remaining")}: ${plan.free.toLocaleString()} ${t("addresses")}`}
                />
              )}
            </div>
            <p className="mt-2 text-xs font-mono text-fog">
              {plan.used.toLocaleString()} {t("used")} ·{" "}
              {plan.free.toLocaleString()} {t("freeLeft")}
            </p>
          </div>

          <div className="panel overflow-x-auto">
            <table className="w-full text-sm font-mono">
              <thead>
                <tr className="text-left text-fog border-b border-glassline/15">
                  <th className="px-4 py-3 font-medium">{t("thSubnet")}</th>
                  <th className="px-4 py-3 font-medium">{t("thNeed")}</th>
                  <th className="px-4 py-3 font-medium">{t("thNetwork")}</th>
                  <th className="px-4 py-3 font-medium">{t("thRange")}</th>
                  <th className="px-4 py-3 font-medium">{t("thBroadcast")}</th>
                  <th className="px-4 py-3 font-medium">{t("thWaste")}</th>
                </tr>
              </thead>
              <tbody>
                {plan.rows.map((r, i) => (
                  <tr key={i} className="border-b border-glassline/10 last:border-0">
                    <td className="px-4 py-3">
                      <span
                        className="inline-block w-2.5 h-2.5 rounded-sm mr-2 align-middle"
                        style={{ background: r.subnet ? COLORS[i % COLORS.length] : "#E06C6C" }}
                      />
                      {r.name}
                    </td>
                    <td className="px-4 py-3">{r.hosts}</td>
                    {r.error ? (
                      <td colSpan={4} className="px-4 py-3 text-bad font-display">
                        {t(r.error)}
                      </td>
                    ) : (
                      <>
                        <td className="px-4 py-3 text-amber">
                          {r.subnet.network}/{r.prefix}
                        </td>
                        <td className="px-4 py-3">
                          {r.subnet.firstHost} – {r.subnet.lastHost}
                        </td>
                        <td className="px-4 py-3">{r.subnet.broadcast}</td>
                        <td className="px-4 py-3 text-fog">{r.waste}</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
