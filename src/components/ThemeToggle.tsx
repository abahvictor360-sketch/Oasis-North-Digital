"use client";

import { useSyncExternalStore } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import {
  getResolvedTheme,
  getThemePref,
  setThemePref,
  subscribeTheme,
  type ThemePref,
} from "@/lib/theme";

/**
 * One-tap switch for the header: flips between light and dark.
 * The icon is chosen by CSS from <html data-theme>, so it is right on the
 * first paint and never mismatches during hydration.
 */
export function ThemeToggle({ className = "" }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={() =>
        setThemePref(getResolvedTheme() === "dark" ? "light" : "dark")
      }
      aria-label="Switch between light and dark mode"
      title="Switch between light and dark mode"
      className={`flex h-10 w-10 items-center justify-center rounded-lg border border-border text-muted transition hover:border-accent hover:text-accent ${className}`}
    >
      <Sun className="hidden h-5 w-5 dark:block" aria-hidden="true" />
      <Moon className="block h-5 w-5 dark:hidden" aria-hidden="true" />
    </button>
  );
}

const OPTIONS: { value: ThemePref; label: string; Icon: typeof Sun }[] = [
  { value: "system", label: "System", Icon: Monitor },
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
];

/** System / Light / Dark picker, so visitors can go back to following their device. */
export function ThemePicker({ className = "" }: { className?: string }) {
  const pref = useSyncExternalStore(
    subscribeTheme,
    getThemePref,
    () => "system" as ThemePref,
  );

  return (
    <div
      role="radiogroup"
      aria-label="Colour theme"
      className={`inline-flex rounded-full border border-border bg-bg-card p-1 ${className}`}
    >
      {OPTIONS.map(({ value, label, Icon }) => {
        const selected = pref === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => setThemePref(value)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              selected
                ? "bg-accent text-on-accent"
                : "text-muted hover:text-text"
            }`}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            {label}
          </button>
        );
      })}
    </div>
  );
}
