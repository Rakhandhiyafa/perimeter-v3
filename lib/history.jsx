"use client";

import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n";

const MAX_ITEMS = 8;

export function useLocalHistory(key) {
  const [items, setItems] = useState([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) setItems(JSON.parse(raw));
    } catch {}
  }, [key]);

  const push = (value) => {
    setItems((prev) => {
      const next = [value, ...prev.filter((v) => v !== value)].slice(0, MAX_ITEMS);
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const clear = () => {
    setItems([]);
    try {
      localStorage.removeItem(key);
    } catch {}
  };

  return { items, push, clear };
}

export function HistoryChips({ items, onPick, onClear }) {
  const { t } = useT();
  if (!items.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 no-print">
      <span className="kv-label">{t("history")}</span>
      {items.map((v) => (
        <button key={v} className="chip" onClick={() => onPick(v)}>
          {v}
        </button>
      ))}
      <button
        className="text-xs text-fog/60 hover:text-bad transition underline underline-offset-2"
        onClick={onClear}
      >
        {t("clear")}
      </button>
    </div>
  );
}
