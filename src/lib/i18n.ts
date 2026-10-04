import { useCallback, useSyncExternalStore } from "react";
import { enUS, es } from "date-fns/locale";
import * as L from "@/lib/labels";

export type Lang = "es" | "en";
const KEY = "app-lang";
const listeners = new Set<() => void>();

function read(): Lang {
  try {
    return localStorage.getItem(KEY) === "en" ? "en" : "es";
  } catch {
    return "es";
  }
}

export function setLang(l: Lang) {
  try {
    localStorage.setItem(KEY, l);
    document.documentElement.lang = l;
  } catch {
    /* ignore */
  }
  listeners.forEach((f) => f());
}

function subscribe(f: () => void) {
  listeners.add(f);
  return () => listeners.delete(f);
}

/** Current language; Spanish during SSR and first render. */
export function useLang(): Lang {
  return useSyncExternalStore(subscribe, read, () => "es");
}

/** Inline translator: t("Hoy", "Today"). Spanish is the source text. */
export function useT() {
  const lang = useLang();
  return useCallback((esText: string, enText: string) => (lang === "en" ? enText : esText), [lang]);
}

export function useDateLocale() {
  return useLang() === "en" ? enUS : es;
}

export function timeLocale(lang: Lang) {
  return lang === "en" ? "en-GB" : "es-ES";
}

/** Language-aware shared labels (weekdays, incident and shift statuses). */
export function useLabels() {
  const en = useLang() === "en";
  return {
    WEEKDAYS: en ? L.WEEKDAYS_EN : L.WEEKDAYS,
    CATEGORY_LABEL: en ? L.CATEGORY_LABEL_EN : L.CATEGORY_LABEL,
    PRIORITY_LABEL: en ? L.PRIORITY_LABEL_EN : L.PRIORITY_LABEL,
    STATUS_LABEL: en ? L.STATUS_LABEL_EN : L.STATUS_LABEL,
    SHIFT_STATUS_LABEL: en ? L.SHIFT_STATUS_LABEL_EN : L.SHIFT_STATUS_LABEL,
  };
}
