"use client";

import {
  createContext,
  useContext,
  useSyncExternalStore,
  type ReactNode,
} from "react";

export type Language = "en" | "vi";
const key = "duxbooth-language";
const changeEvent = "duxbooth-language-change";
const Context = createContext<Language>("en");

function getLanguage(): Language {
  try {
    return localStorage.getItem(key) === "vi" ? "vi" : "en";
  } catch {
    return "en";
  }
}

function subscribe(callback: () => void) {
  const update = () => {
    document.documentElement.lang = getLanguage();
    callback();
  };
  update();
  addEventListener(changeEvent, update);
  addEventListener("storage", update);
  return () => {
    removeEventListener(changeEvent, update);
    removeEventListener("storage", update);
  };
}

export function setLanguage(value: Language) {
  try {
    localStorage.setItem(key, value);
  } catch {
    return;
  }
  dispatchEvent(new Event(changeEvent));
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const lang = useSyncExternalStore(
    subscribe,
    getLanguage,
    (): Language => "en",
  );
  return <Context.Provider value={lang}>{children}</Context.Provider>;
}

export function useLanguage() {
  const lang = useContext(Context);
  return { lang, t: (en: string, vi: string) => (lang === "vi" ? vi : en) };
}
