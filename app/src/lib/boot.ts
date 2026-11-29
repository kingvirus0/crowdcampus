// Inline scripts that run in <head> before first paint. Plain strings in a
// server-safe module: importing these from a "use client" file would make
// Next.js inline a client-reference stub instead of the script.

export const THEME_KEY = "cc-theme";
export const STYLE_KEY = "cc-style";
export const BUILD_KEY = "cc-build"; // "every" | "first" | "off"
export const PLAYED_KEY = "cc-swarm-played";

export const THEMES = ["light", "dark", "adire", "solana"] as const;
export const STYLES = ["flat", "neu", "clay", "glass", "skeuo"] as const;
export type ThemeId = (typeof THEMES)[number];
export type StyleId = (typeof STYLES)[number];
export type BuildMode = "every" | "first" | "off";

/** Saved colour theme (else the OS preference) and surface style, applied before paint. */
export const THEME_BOOT_SCRIPT = `try{var d=document.documentElement,t=localStorage.getItem('${THEME_KEY}'),s=localStorage.getItem('${STYLE_KEY}');if(${JSON.stringify(THEMES)}.indexOf(t)<0){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}if(${JSON.stringify(STYLES)}.indexOf(s)<0){s='flat'}d.dataset.theme=t;d.dataset.style=s}catch(e){document.documentElement.dataset.theme='light';document.documentElement.dataset.style='flat'}`;

/**
 * Hide unbuilt elements before paint when the swarm build will play:
 * every page load ("every", the default), first visit only ("first"), or never ("off").
 * Failsafe: reveal everything if the build hasn't started within 3s.
 */
export const SWARM_BOOT_SCRIPT = `try{var m=localStorage.getItem('${BUILD_KEY}')||'every';if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&m!=='off'&&(m==='every'||!sessionStorage.getItem('${PLAYED_KEY}'))){document.documentElement.classList.add('sb-run');setTimeout(function(){if(!window.__sbStarted)document.documentElement.classList.remove('sb-run')},3000)}}catch(e){}`;

export function readBuildMode(): BuildMode {
  try {
    const m = localStorage.getItem(BUILD_KEY);
    return m === "first" || m === "off" ? m : "every";
  } catch {
    return "every";
  }
}
