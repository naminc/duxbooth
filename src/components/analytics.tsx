"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useLanguage } from "./language";

const containerId = "GTM-MDDBLSKH";
// This is the GA4 destination in the published container.
const disableMeasurement = "ga-disable-G-XEKPJ02578";
const scriptId = "duxbooth-gtm";
const preferenceKey = "duxbooth-analytics";
const preferenceEvent = "duxbooth-analytics-change";

const advertisingConsent = {
  ad_storage: "denied",
  ad_user_data: "denied",
  ad_personalization: "denied",
} as const;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    [disableMeasurement]?: boolean;
  }
}

let temporaryPreference: boolean | undefined;

function getPreference() {
  if (temporaryPreference !== undefined) return temporaryPreference;
  try {
    return localStorage.getItem(preferenceKey) !== "disabled";
  } catch {
    return true;
  }
}

function subscribe(onChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === preferenceKey || event.key === null) onChange();
  };
  window.addEventListener(preferenceEvent, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(preferenceEvent, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

function setPreference(enabled: boolean) {
  try {
    if (enabled) localStorage.removeItem(preferenceKey);
    else localStorage.setItem(preferenceKey, "disabled");
    temporaryPreference = undefined;
  } catch {
    temporaryPreference = enabled;
  }
  window.dispatchEvent(new Event(preferenceEvent));
}

function useAnalyticsPreference() {
  // Keep the server snapshot inert until the stored opt-out is read in the browser.
  return useSyncExternalStore(subscribe, getPreference, () => false);
}

export function Analytics() {
  const enabled = useAnalyticsPreference();

  useEffect(() => {
    window[disableMeasurement] = !enabled;
    const consent = {
      ...advertisingConsent,
      analytics_storage: enabled ? "granted" : "denied",
    };
    if (document.getElementById(scriptId)) {
      window.gtag?.("consent", "update", consent);
      return;
    }
    if (!enabled) return;

    const dataLayer = (window.dataLayer ??= []);
    window.gtag ??= function () {
      // The Google tag bootstrap expects the native arguments object.
      // eslint-disable-next-line prefer-rest-params
      dataLayer.push(arguments);
    };
    window.gtag("consent", "default", consent);
    window.gtag("set", {
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    });
    window.gtag("js", new Date());

    const script = document.createElement("script");
    script.id = scriptId;
    script.async = true;
    script.src = "https://www.googletagmanager.com/gtm.js?id=" + containerId;
    script.addEventListener("error", () => script.remove(), { once: true });
    document.head.append(script);
  }, [enabled]);

  return null;
}

export function AnalyticsPreference() {
  const { t } = useLanguage();
  const enabled = useAnalyticsPreference();

  return (
    <label className="check">
      <input
        type="checkbox"
        checked={enabled}
        onChange={(event) => setPreference(event.target.checked)}
      />
      {t("Allow Google Analytics", "Cho phép Google Analytics")}
    </label>
  );
}
