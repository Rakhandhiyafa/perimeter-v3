"use client";

import { useEffect, useState } from "react";
import { Network, GitBranch, ShieldCheck, Radar, Globe, Sun, Moon } from "lucide-react";
import { LangProvider, useT } from "@/lib/i18n";
import SubnetCalculator from "@/components/SubnetCalculator";
import VlsmPlanner from "@/components/VlsmPlanner";
import HeaderInspector from "@/components/HeaderInspector";
import DnsLookup from "@/components/DnsLookup";

const TABS = [
  { id: "cidr", label: "Subnet / CIDR", icon: Network },
  { id: "vlsm", label: "VLSM Planner", icon: GitBranch },
  { id: "headers", label: "Header Inspector", icon: ShieldCheck },
  { id: "dns", label: "DNS Lookup", icon: Globe },
];

function BootScreen({ fading }) {
  return (
    <div className={`boot-screen ${fading ? "boot-fade" : ""}`} aria-hidden="true">
      <div className="boot-inner">
        <div className="boot-radar">
          <Radar className="w-7 h-7 text-amber" />
        </div>
        <div className="boot-word">Perimeter</div>
        <div className="boot-line">
          <span />
        </div>
      </div>
    </div>
  );
}

function Shell() {
  const { lang, setLang, t } = useT();
  const [tab, setTab] = useState("cidr");
  const [dark, setDark] = useState(true);
  const [booting, setBooting] = useState(true);
  const [bootFading, setBootFading] = useState(false);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("tab");
    if (q && TABS.some((x) => x.id === q)) setTab(q);
    setDark(!document.documentElement.classList.contains("light"));

    // Boot sequence — near-instant for reduced-motion users.
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const showFor = reduced ? 120 : 1500;
    const t1 = setTimeout(() => setBootFading(true), showFor);
    const t2 = setTimeout(() => setBooting(false), showFor + 480);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  const switchTab = (id) => {
    setTab(id);
    const q = new URLSearchParams();
    q.set("tab", id);
    window.history.replaceState(null, "", `?${q}`);
  };

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("light", !next);
    try {
      localStorage.setItem("perimeter.theme", next ? "dark" : "light");
    } catch {}
  };

  return (
    <>
      {booting && <BootScreen fading={bootFading} />}

      <main className="max-w-5xl mx-auto px-4 py-6 sm:py-10">
        <header className="mb-6 sm:mb-8 flex flex-wrap items-center gap-3">
          <div className="p-2.5 rounded-2xl panel !rounded-2xl hover-lift">
            <Radar className="w-5 h-5 text-amber" aria-hidden />
          </div>
          <div className="min-w-0 mr-auto">
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">Perimeter</h1>
            <p className="text-xs sm:text-sm text-fog">{t("tagline")}</p>
          </div>
          <div className="flex items-center gap-2 no-print">
            <div className="flex rounded-xl overflow-hidden border border-glassline/15">
              {["en", "id"].map((l) => (
                <button
                  key={l}
                  onClick={() => setLang(l)}
                  className={`px-3 py-2 text-xs font-mono uppercase transition ${
                    lang === l ? "bg-amber/20 text-amber" : "text-fog hover:text-paper"
                  }`}
                  aria-pressed={lang === l}
                  aria-label={l === "en" ? "English" : "Bahasa Indonesia"}
                >
                  {l}
                </button>
              ))}
            </div>
            <button
              onClick={toggleTheme}
              className="icon-btn hover-lift"
              aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
            >
              {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <nav
          className="flex gap-2 mb-6 overflow-x-auto pb-1 -mb-1 sm:flex-wrap sm:overflow-visible sm:pb-0 no-print"
          aria-label="Tools"
        >
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => switchTab(id)}
              className={`tab flex items-center gap-2 shrink-0 ${tab === id ? "tab-active" : ""}`}
              aria-pressed={tab === id}
            >
              <Icon className="w-4 h-4" aria-hidden />
              {label}
            </button>
          ))}
        </nav>

        <div key={tab} className="tool-enter mt-6">
          {tab === "cidr" && <SubnetCalculator />}
          {tab === "vlsm" && <VlsmPlanner />}
          {tab === "headers" && <HeaderInspector />}
          {tab === "dns" && <DnsLookup />}
        </div>

        <footer className="mt-12 flex flex-col sm:flex-row sm:items-end gap-3 text-xs text-fog/70 leading-relaxed no-print">
          <p className="flex-1">{t("footer")}</p>
          <p className="font-mono tracking-widest text-fog/50 select-none shrink-0">
            © {new Date().getFullYear()} · <span className="text-amber/70">Rkhnn</span>
          </p>
        </footer>
      </main>
    </>
  );
}

export default function Home() {
  return (
    <LangProvider>
      <Shell />
    </LangProvider>
  );
}
