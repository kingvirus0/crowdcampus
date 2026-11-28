// Inline scripts that run in <head> before first paint. Plain strings in a
// server-safe module: importing these from a "use client" file would make
// Next.js inline a client-reference stub instead of the script.

export const THEME_KEY = "cc-theme";
export const PLAYED_KEY = "cc-swarm-played";

/** Saved theme, else the OS preference, applied before paint (no flash). */
export const THEME_BOOT_SCRIPT = `try{var t=localStorage.getItem('${THEME_KEY}');if(t!=='light'&&t!=='dark'&&t!=='adire'){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme='light'}`;

/** Hide unbuilt elements before paint if the swarm intro will play; failsafe after 3s. */
export const SWARM_BOOT_SCRIPT = `try{if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&!sessionStorage.getItem('${PLAYED_KEY}')){document.documentElement.classList.add('sb-run');setTimeout(function(){if(!window.__sbStarted)document.documentElement.classList.remove('sb-run')},3000)}}catch(e){}`;
