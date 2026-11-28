"use client";

import { useEffect, useState } from "react";
import { Moon, Sparkles, Sun } from "lucide-react";
import { THEME_KEY } from "@/lib/boot";

export const THEMES = [
  { id: "light", label: "Light", Icon: Sun },
  { id: "dark", label: "Dark", Icon: Moon },
  { id: "adire", label: "Adire", Icon: Sparkles },
] as const;
export type ThemeId = (typeof THEMES)[number]["id"];
export const THEME_EVENT = "cc-theme-change";


export function ThemeSwitcher() {
  const [theme, setTheme] = useState<ThemeId | null>(null);

  useEffect(() => {
    setTheme((document.documentElement.dataset.theme as ThemeId) || "light");
  }, []);

  const choose = (t: ThemeId) => {
    document.documentElement.dataset.theme = t;
    try {
      localStorage.setItem(THEME_KEY, t);
    } catch {
      /* choice just won't persist */
    }
    setTheme(t);
    window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: t }));
  };

  return (
    <div role="radiogroup" aria-label="Theme" className="flex items-center rounded-full border border-line bg-card p-0.5">
      {THEMES.map(({ id, label, Icon }) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={theme === id}
          title={`${label} theme`}
          onClick={() => choose(id)}
          className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
            theme === id ? "bg-brand text-white" : "text-muted hover:text-ink"
          }`}
        >
          <Icon className="h-3.5 w-3.5" aria-hidden />
          <span className="sr-only">{label}</span>
        </button>
      ))}
    </div>
  );
}
