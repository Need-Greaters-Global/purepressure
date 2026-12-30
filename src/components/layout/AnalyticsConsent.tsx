"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";

/**
 * Google Tag Manager (which loads Google Analytics), only after the visitor accepts cookies.
 *
 * NEXT_PUBLIC_GTM_ID is set on Vercel for production only, and the host check keeps the
 * vercel.app address out of the client's numbers. The notice comes back on the Privacy
 * Policy page, where a visitor can change the choice.
 */
const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID ?? "";
const KEY = "analytics-consent";
const CHANGED = "analytics-consent-change";

type Choice = "accepted" | "declined";
type State = Choice | "none" | "off";

function readState(): State {
  if (!/^GTM-[A-Z0-9]+$/.test(GTM_ID)) return "off";
  if (!/^(www\.)?purepressure\.ca$/.test(window.location.hostname)) return "off";
  try {
    const value = localStorage.getItem(KEY);
    return value === "accepted" || value === "declined" ? value : "none";
  } catch {
    return "off";
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  return () => window.removeEventListener(CHANGED, onChange);
}

type TagWindow = Window & { dataLayer?: object[] };
const isLoaded = () => document.getElementById("gtm") !== null;

function load() {
  if (isLoaded()) return;
  const w = window as TagWindow;
  (w.dataLayer = w.dataLayer || []).push({ "gtm.start": Date.now(), event: "gtm.js" });
  const script = document.createElement("script");
  script.id = "gtm";
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`;
  document.head.appendChild(script);
}

function clearCookies() {
  for (const cookie of document.cookie.split(";")) {
    const name = cookie.split("=")[0].trim();
    if (!/^_ga(_|$)/.test(name)) continue;
    document.cookie = `${name}=; path=/; max-age=0`;
    document.cookie = `${name}=; path=/; max-age=0; domain=.purepressure.ca`;
  }
}

function choose(value: Choice) {
  localStorage.setItem(KEY, value);
  if (value === "declined") {
    clearCookies();
    if (isLoaded()) return window.location.reload();
  }
  window.dispatchEvent(new Event(CHANGED));
}

const buttonClass =
  "min-h-11 flex-1 cursor-pointer border-2 border-[var(--color-primary-dark)] bg-white px-4 py-2 font-[family-name:var(--font-roboto-condensed)] text-sm font-bold uppercase tracking-wide text-[var(--color-primary-dark)] transition-colors hover:bg-[var(--color-primary-dark)] hover:text-white focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]";

export function AnalyticsConsent() {
  const pathname = usePathname();
  const state = useSyncExternalStore<State>(subscribe, readState, () => "off");

  useEffect(() => {
    // Google can write its cookie once more while the page reloads after a visitor turns it off.
    if (state === "declined") clearCookies();
    if (state !== "accepted") return;
    load();
    // Phone links: only the click is counted.
    const onClick = (event: MouseEvent) => {
      if ((event.target as Element).closest?.("a[href^='tel:']")) {
        (window as TagWindow).dataLayer?.push({ event: "phone_call_click" });
      }
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [state]);

  if (state === "off" || (state !== "none" && pathname !== "/privacy-policy")) return null;

  return (
    <section
      aria-label="Cookie choice"
      className="fixed bottom-4 left-4 z-50 w-[400px] max-w-[calc(100vw-2rem)] border border-t-4 border-gray-200 border-t-[var(--color-primary)] bg-white p-5 text-[15px] leading-normal text-gray-700 shadow-xl"
    >
      <p className="mb-4">
        {state === "none" ? (
          <>
            May we use Google Analytics cookies to count visits to this website? They stay
            off unless you accept. You can change your choice on our{" "}
            <Link href="/privacy-policy" className="text-[var(--color-primary-dark)] underline">
              Privacy Policy
            </Link>{" "}
            page.
          </>
        ) : (
          <>
            Google Analytics cookies are <strong>{state === "accepted" ? "on" : "off"}</strong>{" "}
            in this browser. You can change that here.
          </>
        )}
      </p>
      <div className="flex gap-3">
        <button type="button" className={buttonClass} onClick={() => choose("declined")}>
          Decline
        </button>
        <button type="button" className={buttonClass} onClick={() => choose("accepted")}>
          Accept
        </button>
      </div>
    </section>
  );
}
