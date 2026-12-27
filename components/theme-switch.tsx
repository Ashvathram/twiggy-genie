"use client";

import { useSyncExternalStore } from "react";

const deviceIsDark = () => matchMedia("(prefers-color-scheme: dark)");

// The choice made with the switch, or the device's setting if there is none.
function isDarkNow() {
  const chosen = document.documentElement.dataset.theme;
  return chosen ? chosen === "dark" : deviceIsDark().matches;
}

// Tells React when to look again: the switch was pressed, or the device changed.
function onThemeChange(lookAgain: () => void) {
  const watcher = new MutationObserver(lookAgain);
  watcher.observe(document.documentElement, {
    attributeFilter: ["data-theme"],
  });
  const device = deviceIsDark();
  device.addEventListener("change", lookAgain);
  return () => {
    watcher.disconnect();
    device.removeEventListener("change", lookAgain);
  };
}

function choose(theme: "light" | "dark") {
  // The colours in globals.css follow this attribute.
  document.documentElement.dataset.theme = theme;
  // app/layout.tsx reads the cookie on the next visit. It lasts a year.
  document.cookie = `theme=${theme}; path=/; max-age=31536000; samesite=lax`;
}

export function ThemeSwitch() {
  const isDark = useSyncExternalStore(onThemeChange, isDarkNow, () => false);
  const label = isDark ? "Use light mode" : "Use dark mode";
  return (
    <button
      onClick={() => choose(isDark ? "light" : "dark")}
      aria-label={label}
      title={label}
      className="cursor-pointer rounded-full p-1 hover:bg-ink hover:text-slip"
    >
      <svg
        viewBox="0 0 24 24"
        className="size-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {isDark ? (
          <>
            <circle cx="12" cy="12" r="4.5" />
            <path d="M12 1.5v2M12 20.5v2M1.5 12h2M20.5 12h2M4.6 4.6 6 6M18 18l1.4 1.4M4.6 19.4 6 18M18 6l1.4-1.4" />
          </>
        ) : (
          <path d="M20.5 14.5A9 9 0 0 1 9.5 3.5a9 9 0 1 0 11 11z" />
        )}
      </svg>
    </button>
  );
}
