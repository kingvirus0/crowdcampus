"use client";

import { useEffect, useRef, useState } from "react";
import { MousePointer2, Paintbrush, RotateCcw, X } from "lucide-react";
import { BUILD_KEY, STYLE_KEY, THEME_KEY, readBuildMode, type BuildMode, type StyleId, type ThemeId } from "@/lib/boot";
import { CREW_OFF_KEY, CREW_TOGGLE_EVENT, REPLAY_EVENT } from "@/swarm/SwarmBuild";

export const THEME_EVENT = "cc-theme-change";
export const OPEN_APPEARANCE = "cc-appearance-open";

const THEMES: Array<{ id: ThemeId; name: string; note: string; swatch: string[] }> = [
  { id: "light", name: "Light", note: "Clean and bright", swatch: ["#fbfaf7", "#0f1b2d", "#0e7c5a"] },
  { id: "dark", name: "Dark", note: "Navy with mint", swatch: ["#0a1220", "#e8edf4", "#2bb685"] },
  { id: "adire", name: "Adire", note: "Indigo cloth, gold thread", swatch: ["#101a4a", "#f4ecd8", "#e0a526"] },
  { id: "solana", name: "Solana", note: "Purple to green, on-chain", swatch: ["#0b0a16", "#9945ff", "#14f195"] },
];

const STYLES: Array<{ id: StyleId; name: string; note: string }> = [
  { id: "flat", name: "Flat", note: "Crisp borders, easiest to read" },
  { id: "neu", name: "Neumorphism", note: "Soft, moulded from one material" },
  { id: "clay", name: "Claymorphism", note: "Puffy and friendly" },
  { id: "glass", name: "Glass", note: "Frosted panels over colour" },
  { id: "skeuo", name: "Skeuomorphism", note: "Paper, stitching and metal" },
];

const BUILD: Array<{ id: BuildMode; name: string }> = [
  { id: "every", name: "Every page" },
  { id: "first", name: "First visit" },
  { id: "off", name: "Off" },
];

function save(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* preference just won't persist */
  }
}

/** A tiny live sample of a surface style: a card, a button and a progress groove. */
function StyleSample({ id }: { id: StyleId }) {
  const card: Record<StyleId, React.CSSProperties> = {
    flat: { background: "var(--color-card)", border: "1px solid var(--color-line)" },
    neu: { background: "var(--color-paper)", boxShadow: "4px 4px 8px color-mix(in srgb, var(--color-paper) 70%, black), -4px -4px 8px color-mix(in srgb, var(--color-paper) 60%, white)" },
    clay: { background: "var(--color-card)", borderRadius: 14, boxShadow: "0 8px 14px -6px rgb(0 0 0 / .35), inset 0 -3px 6px rgb(0 0 0 / .12), inset 0 3px 5px rgb(255 255 255 / .5)" },
    glass: { background: "color-mix(in srgb, var(--color-card) 50%, transparent)", border: "1px solid rgb(255 255 255 / .35)", backdropFilter: "blur(6px)" },
    skeuo: { background: "linear-gradient(180deg,#fffdf7,#efe5d3)", outline: "1px dashed #b79f7c", outlineOffset: -4, boxShadow: "0 3px 6px rgb(40 25 10 / .3)" },
  };
  const backdrop: Record<StyleId, string> = {
    flat: "var(--color-paper)",
    neu: "var(--color-paper)",
    clay: "color-mix(in srgb, var(--color-violet) 12%, var(--color-paper))",
    glass: "radial-gradient(circle at 20% 30%, var(--color-brand), transparent 55%), radial-gradient(circle at 85% 70%, var(--color-sky), transparent 55%), var(--color-paper)",
    skeuo: "repeating-linear-gradient(0deg, rgb(0 0 0 / .05) 0 1px, transparent 1px 3px), #d9cbb2",
  };
  return (
    <div className="flex h-16 items-center justify-center rounded-lg p-2" style={{ background: backdrop[id] }} aria-hidden>
      <div className="flex w-full items-center gap-2 rounded-lg p-2" style={card[id]}>
        <span
          className="h-4 w-8 rounded"
          style={{
            background: id === "skeuo" ? "linear-gradient(180deg,#6fd08f,#2b7d48)" : "var(--color-brand)",
            boxShadow: id === "neu" ? "2px 2px 4px color-mix(in srgb, var(--color-paper) 70%, black)" : undefined,
          }}
        />
        <span
          className="h-2 flex-1 rounded-full"
          style={{
            background: "var(--color-line)",
            boxShadow: id === "neu" || id === "skeuo" ? "inset 1px 1px 3px rgb(0 0 0 / .3)" : undefined,
          }}
        />
      </div>
    </div>
  );
}

export function AppearancePanel() {
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState<ThemeId>("light");
  const [style, setStyle] = useState<StyleId>("flat");
  const [build, setBuild] = useState<BuildMode>("every");
  const [crew, setCrew] = useState(true);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const d = document.documentElement;
    setTheme((d.dataset.theme as ThemeId) || "light");
    setStyle((d.dataset.style as StyleId) || "flat");
    setBuild(readBuildMode());
    try {
      setCrew(localStorage.getItem(CREW_OFF_KEY) !== "1");
    } catch {
      /* default on */
    }
    const show = () => setOpen(true);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener(OPEN_APPEARANCE, show);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener(OPEN_APPEARANCE, show);
      window.removeEventListener("keydown", esc);
    };
  }, []);

  useEffect(() => {
    if (open) panel.current?.focus();
  }, [open]);

  const pickTheme = (t: ThemeId) => {
    document.documentElement.dataset.theme = t;
    save(THEME_KEY, t);
    setTheme(t);
    window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: t }));
  };
  const pickStyle = (s: StyleId) => {
    document.documentElement.dataset.style = s;
    save(STYLE_KEY, s);
    setStyle(s);
    window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: document.documentElement.dataset.theme }));
  };
  const pickBuild = (b: BuildMode) => {
    save(BUILD_KEY, b);
    setBuild(b);
  };
  const toggleCrew = () => {
    window.dispatchEvent(new Event(CREW_TOGGLE_EVENT));
    setCrew((c) => !c);
  };

  const option = (active: boolean) =>
    `w-full rounded-xl border p-3 text-left transition-colors ${active ? "border-brand ring-2 ring-brand/30" : "border-line hover:border-ink-soft"}`;

  return (
    <>
      {/* Edge tab, visible on every page */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-expanded={open}
        aria-controls="appearance-panel"
        className="fixed right-0 top-1/2 z-40 hidden -translate-y-1/2 items-center gap-2 rounded-l-xl bg-night px-2 py-3 text-xs font-semibold text-white shadow-lg sm:flex"
        style={{ writingMode: "vertical-rl", paddingRight: "max(0.5rem, env(safe-area-inset-right, 0px))" }}
      >
        <Paintbrush className="h-4 w-4 rotate-90" aria-hidden /> Appearance
      </button>

      {open && <div className="fixed inset-0 z-50 bg-night/40 backdrop-blur-[2px]" onClick={() => setOpen(false)} aria-hidden />}
      <div
        id="appearance-panel"
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Appearance"
        hidden={!open}
        className="fixed inset-y-0 right-0 z-50 flex w-[min(92vw,380px)] flex-col gap-6 overflow-y-auto border-l border-line bg-card p-5 text-ink shadow-2xl outline-none"
        style={{ paddingTop: "calc(1.25rem + env(safe-area-inset-top, 0px))", paddingBottom: "calc(1.25rem + env(safe-area-inset-bottom, 0px))", paddingRight: "max(1.25rem, env(safe-area-inset-right, 0px))" }}
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold">Appearance</h2>
          <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="rounded-lg p-1.5 text-muted hover:text-ink">
            <X className="h-5 w-5" />
          </button>
        </div>

        <section>
          <h3 className="text-xs font-semibold uppercase tracking-widest text-muted">Colour theme</h3>
          <div className="mt-3 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Colour theme">
            {THEMES.map((t) => (
              <button key={t.id} type="button" role="radio" aria-checked={theme === t.id} onClick={() => pickTheme(t.id)} className={option(theme === t.id)}>
                <span className="flex h-8 overflow-hidden rounded-md" aria-hidden>
                  {t.swatch.map((c) => (
                    <span key={c} className="flex-1" style={{ background: t.id === "solana" && c === "#9945ff" ? "linear-gradient(90deg,#9945ff,#14f195)" : c }} />
                  ))}
                </span>
                <span className="mt-2 block text-sm font-semibold">{t.name}</span>
                <span className="block text-xs text-muted">{t.note}</span>
              </button>
            ))}
          </div>
        </section>

        <section>
          <h3 className="text-xs font-semibold uppercase tracking-widest text-muted">Surface style</h3>
          <p className="mt-1 text-xs text-muted">Works with any colour theme.</p>
          <div className="mt-3 grid gap-2" role="radiogroup" aria-label="Surface style">
            {STYLES.map((s) => (
              <button key={s.id} type="button" role="radio" aria-checked={style === s.id} onClick={() => pickStyle(s.id)} className={`${option(style === s.id)} grid grid-cols-[96px_1fr] items-center gap-3`}>
                <StyleSample id={s.id} />
                <span>
                  <span className="block text-sm font-semibold">{s.name}</span>
                  <span className="block text-xs text-muted">{s.note}</span>
                </span>
              </button>
            ))}
          </div>
        </section>

        <section>
          <h3 className="text-xs font-semibold uppercase tracking-widest text-muted">Motion</h3>
          <p className="mt-3 text-sm font-medium">Cursor crew builds the page</p>
          <div className="mt-2 grid grid-cols-3 gap-1 rounded-xl border border-line p-1" role="radiogroup" aria-label="Build animation">
            {BUILD.map((b) => (
              <button
                key={b.id}
                type="button"
                role="radio"
                aria-checked={build === b.id}
                onClick={() => pickBuild(b.id)}
                className={`rounded-lg px-2 py-2 text-xs font-semibold ${build === b.id ? "bg-brand text-white" : "text-ink-soft hover:text-ink"}`}
              >
                {b.name}
              </button>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-sm font-medium">
              <MousePointer2 className="h-4 w-4" aria-hidden /> Cursors follow your mouse
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={crew}
              onClick={toggleCrew}
              className={`flex h-7 w-12 items-center rounded-full p-1 transition-colors ${crew ? "bg-brand" : "bg-line"}`}
            >
              <span className={`h-5 w-5 rounded-full bg-white shadow transition-transform ${crew ? "translate-x-5" : ""}`} />
              <span className="sr-only">Cursors follow your mouse</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              window.dispatchEvent(new Event(REPLAY_EVENT));
            }}
            className="mt-4 inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm font-semibold hover:border-ink-soft"
          >
            <RotateCcw className="h-4 w-4" aria-hidden /> Replay the build now
          </button>
        </section>
      </div>
    </>
  );
}

/** Header button that opens the panel. */
export function AppearanceButton() {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(OPEN_APPEARANCE))}
      title="Appearance"
      className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-card text-ink-soft hover:text-ink"
    >
      <Paintbrush className="h-4 w-4" aria-hidden />
      <span className="sr-only">Appearance</span>
    </button>
  );
}
