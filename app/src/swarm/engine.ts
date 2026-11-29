// Swarm build engine.
//
// A crew of multiplayer-style cursors builds the page in front of the visitor.
// Elements opt in with data-build="frame" | "type" | "bar" | "button":
//   frame  - crosshair drags a selection rectangle; the element is uncovered
//            exactly under the rectangle as it grows, with a live W × H label
//   type   - an I-beam types the text; the cursor rides the caret
//   bar    - a resize cursor drags a progress fill from 0 to its value
//   button - a quick frame, then a click ripple
// Children wait for their nearest data-build ancestor. Only elements near the
// viewport are built; the rest wait until the visitor scrolls to them.
//
// State lives in data attributes (data-sb), never classes, so React re-renders
// can't wipe it. Typed text mutates the existing text node's nodeValue, so
// React's node references stay valid.

type Kind = "frame" | "type" | "bar" | "button";
export type Glyph = "arrow" | "cross" | "ibeam" | "resize";

export interface Builder {
  name: string;
  color: string;
}

export interface SwarmCallbacks {
  onPhase?: (phase: "building" | "waiting" | "done") => void;
  /** Animation speed multiplier: 1 for a first visit, faster when rebuilding on navigation. */
  speed?: number;
}

export const GLYPHS: Record<Glyph, (c: string) => string> = {
  arrow: (c) =>
    `<svg width="22" height="22" viewBox="0 0 22 22"><path d="M3 2.5 18.5 9.6l-6.6 1.9-2.4 6.7z" fill="${c}" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>`,
  cross: (c) =>
    `<svg width="22" height="22" viewBox="0 0 22 22" style="transform:translate(-11px,-11px)"><path d="M11 2v18M2 11h18" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M11 2v18M2 11h18" stroke="${c}" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  ibeam: (c) =>
    `<svg width="22" height="22" viewBox="0 0 22 22" style="transform:translate(-11px,-11px)"><path d="M7 3h8M11 3v16M7 19h8" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M7 3h8M11 3v16M7 19h8" stroke="${c}" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  resize: (c) =>
    `<svg width="26" height="22" viewBox="0 0 26 22" style="transform:translate(-13px,-11px)"><path d="M3 11h20M3 11l4.5-4.5M3 11l4.5 4.5M23 11l-4.5-4.5M23 11l-4.5 4.5" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M3 11h20M3 11l4.5-4.5M3 11l4.5 4.5M23 11l-4.5-4.5M23 11l-4.5 4.5" stroke="${c}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>`,
};

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

/** Document-space rect (survives scrolling). */
function docRect(el: Element) {
  const r = el.getBoundingClientRect();
  return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height };
}

function kindOf(el: HTMLElement): Kind {
  const k = el.dataset.build as Kind;
  if (k === "type") {
    // Only plain single-text-node elements can be typed safely.
    const only = el.childNodes.length === 1 && el.firstChild?.nodeType === Node.TEXT_NODE;
    const len = el.textContent?.length ?? 0;
    return only && len > 0 && len <= 80 ? "type" : "frame";
  }
  return k === "bar" || k === "button" ? k : "frame";
}

class Worker {
  x: number;
  y: number;
  node: HTMLDivElement;
  glyphEl: HTMLSpanElement;
  glyph: Glyph | null = null;
  parked = false;

  constructor(
    public b: Builder,
    layer: HTMLElement,
    x: number,
    y: number
  ) {
    this.x = x;
    this.y = y;
    this.node = document.createElement("div");
    this.node.className = "sb-cursor";
    this.glyphEl = document.createElement("span");
    this.glyphEl.className = "sb-glyph";
    this.node.appendChild(this.glyphEl);
    layer.appendChild(this.node);
    this.setGlyph("arrow");
    this.place();
  }

  setGlyph(g: Glyph) {
    if (this.glyph === g) return;
    this.glyph = g;
    this.glyphEl.innerHTML = GLYPHS[g](this.b.color);
  }

  place() {
    this.node.style.transform = `translate3d(${this.x}px, ${this.y}px, 0)`;
  }
}

export class Swarm {
  private layer!: HTMLDivElement;
  private workers: Worker[] = [];
  private cancelled = false;
  private wake: (() => void) | null = null;
  private speed = 1;
  private phase: "building" | "waiting" | "done" | null = null;
  private onScroll = () => this.poke();
  private onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") this.skip();
  };

  constructor(
    private crew: Builder[],
    private cb: SwarmCallbacks = {}
  ) {
    this.speed = cb.speed ?? 1;
  }

  start() {
    const root = document.documentElement;
    root.classList.add("sb-run");
    (window as unknown as { __sbStarted?: boolean }).__sbStarted = true;

    this.layer = document.createElement("div");
    this.layer.className = "sb-layer";
    this.layer.setAttribute("aria-hidden", "true");
    document.body.appendChild(this.layer);

    // Crew enters from just outside the viewport edges.
    const n = innerWidth < 640 ? Math.min(4, this.crew.length) : this.crew.length;
    for (let i = 0; i < n; i++) {
      const side = i % 4;
      const t = (i + 0.5) / n;
      const x = side === 0 ? -40 : side === 1 ? innerWidth + 40 : t * innerWidth;
      const y = side === 2 ? -40 : side === 3 ? innerHeight + 40 : t * innerHeight;
      this.workers.push(new Worker(this.crew[i], this.layer, x + scrollX, y + scrollY));
    }

    addEventListener("scroll", this.onScroll, { passive: true });
    addEventListener("resize", this.onScroll);
    addEventListener("keydown", this.onKey);
    this.setPhase("building");
    this.workers.forEach((w, i) => this.loop(w, i * 70));
  }

  /** Where the builders are right now, in viewport coordinates. */
  positions() {
    return this.workers.map((w) => ({ x: w.x - scrollX, y: w.y - scrollY }));
  }

  /** Reveal everything immediately and dismiss the crew. */
  skip() {
    if (this.cancelled) return;
    this.cancelled = true;
    document.querySelectorAll<HTMLElement>("[data-build]").forEach((el) => this.restore(el));
    this.teardown();
  }

  destroy() {
    this.skip();
  }

  // ------------------------------------------------------------------ loop

  private setPhase(p: "building" | "waiting" | "done") {
    if (this.phase === p) return;
    this.phase = p;
    this.cb.onPhase?.(p);
  }

  private poke() {
    const w = this.wake;
    this.wake = null;
    w?.();
  }

  private idle(ms: number) {
    return new Promise<void>((r) => {
      const t = setTimeout(r, ms);
      const prev = this.wake;
      this.wake = () => {
        clearTimeout(t);
        prev?.();
        r();
      };
    });
  }

  private async loop(w: Worker, delay: number) {
    await sleep(delay + 180);
    let idleSince = performance.now();
    while (!this.cancelled) {
      if (this.remaining() === 0) {
        this.finish();
        return;
      }
      const el = this.pick(w);
      if (!el) {
        if (!w.parked && performance.now() - idleSince > 700) await this.park(w);
        if (this.workers.every((x) => x.parked)) this.setPhase("waiting");
        await this.idle(260);
        continue;
      }
      if (w.parked) {
        w.parked = false;
        w.node.classList.remove("sb-parked");
      }
      this.setPhase("building");
      await this.build(w, el);
      idleSince = performance.now();
    }
  }

  private remaining() {
    return document.querySelectorAll("[data-build]:not([data-sb=built])").length;
  }

  /** Next ready, on-screen element: document order, nearest of the first few. */
  private pick(w: Worker): HTMLElement | null {
    const top = scrollY - 80;
    const bottom = scrollY + innerHeight + 40;
    const ready: HTMLElement[] = [];
    for (const el of document.querySelectorAll<HTMLElement>("[data-build]:not([data-sb])")) {
      const parent = el.parentElement?.closest<HTMLElement>("[data-build]");
      if (parent && parent.dataset.sb !== "built") continue;
      const r = docRect(el);
      if (r.w === 0 && r.h === 0) {
        this.restore(el); // not rendered (hidden/collapsed): nothing to draw
        continue;
      }
      if (r.y + r.h < top || r.y > bottom) continue;
      ready.push(el);
      if (ready.length >= 3) break;
    }
    if (!ready.length) return null;
    let best = ready[0];
    let bestD = Infinity;
    for (const el of ready) {
      const r = docRect(el);
      const d = Math.hypot(r.x - w.x, r.y - w.y);
      if (d < bestD) {
        bestD = d;
        best = el;
      }
    }
    best.dataset.sb = "claimed";
    return best;
  }

  private finish() {
    if (this.cancelled) return;
    this.cancelled = true;
    this.teardown();
  }

  private async teardown() {
    removeEventListener("scroll", this.onScroll);
    removeEventListener("resize", this.onScroll);
    removeEventListener("keydown", this.onKey);
    this.poke();
    document.documentElement.classList.remove("sb-run");
    this.setPhase("done");
    this.layer.classList.add("sb-leaving");
    await sleep(500);
    this.layer.remove();
  }

  // --------------------------------------------------------------- motion

  /** Curved, eased glide. Duration scales with distance like a real hand. */
  private move(w: Worker, x: number, y: number, ms?: number) {
    const x0 = w.x;
    const y0 = w.y;
    const dist = Math.hypot(x - x0, y - y0);
    if (dist < 1) return Promise.resolve();
    const dur = (ms ?? Math.min(820, 260 + dist * 0.55)) / this.speed;
    // Control point bowed off the straight line.
    const bow = (Math.random() - 0.5) * 0.45 * dist;
    const cx = (x0 + x) / 2 + (-(y - y0) / dist) * bow;
    const cy = (y0 + y) / 2 + ((x - x0) / dist) * bow;
    return this.tween(dur, easeInOut, (t) => {
      const u = 1 - t;
      w.x = u * u * x0 + 2 * u * t * cx + t * t * x;
      w.y = u * u * y0 + 2 * u * t * cy + t * t * y;
      w.place();
    });
  }

  private tween(ms: number, ease: (t: number) => number, frame: (t: number) => void) {
    return new Promise<void>((resolve) => {
      const t0 = performance.now();
      const tick = () => {
        if (this.cancelled) return resolve();
        // rAF's timestamp can predate t0, so time from the real clock and clamp.
        const t = Math.max(0, Math.min(1, (performance.now() - t0) / ms));
        frame(ease(t));
        if (t < 1) requestAnimationFrame(tick);
        else resolve();
      };
      requestAnimationFrame(tick);
    });
  }

  private async park(w: Worker) {
    // Drift to the nearest side edge and fade, so the page is yours to read.
    w.parked = true;
    w.setGlyph("arrow");
    const left = w.x - scrollX < innerWidth / 2;
    await this.move(w, scrollX + (left ? 14 : innerWidth - 60), w.y, 600);
    w.node.classList.add("sb-parked");
  }

  // --------------------------------------------------------------- builds

  private async build(w: Worker, el: HTMLElement) {
    try {
      const kind = kindOf(el);
      if (kind === "type") await this.typeIt(w, el);
      else if (kind === "bar") await this.dragBar(w, el);
      else await this.frame(w, el, kind === "button");
    } finally {
      this.restore(el);
      this.poke();
    }
  }

  /** Mark built and undo every temporary style. */
  private restore(el: HTMLElement) {
    el.dataset.sb = "built";
    el.style.clipPath = "";
    el.style.minHeight = "";
  }

  private async frame(w: Worker, el: HTMLElement, isButton: boolean) {
    const r = docRect(el);
    w.setGlyph("arrow");
    await this.move(w, r.x, r.y);
    if (this.cancelled) return;
    w.setGlyph("cross");

    const box = document.createElement("div");
    box.className = "sb-frame";
    box.style.setProperty("--c", w.b.color);
    box.style.left = `${r.x}px`;
    box.style.top = `${r.y}px`;
    const label = document.createElement("span");
    label.className = "sb-size";
    box.appendChild(label);
    this.layer.appendChild(box);

    // Uncover the element exactly under the growing rectangle.
    el.dataset.sb = "drawing";
    el.style.clipPath = "inset(0 100% 100% 0)";
    const dur = isButton ? 280 : Math.min(620, 300 + (r.w + r.h) * 0.25);
    await this.tween(dur / this.speed, easeOut, (t) => {
      const cw = r.w * t;
      const ch = r.h * t;
      w.x = r.x + cw;
      w.y = r.y + ch;
      w.place();
      box.style.width = `${cw}px`;
      box.style.height = `${ch}px`;
      label.textContent = `${Math.round(cw)} × ${Math.round(ch)}`;
      el.style.clipPath = `inset(0 ${r.w - cw}px ${r.h - ch}px 0)`;
    });
    el.style.clipPath = "";
    box.classList.add("sb-frame--set");

    if (isButton) {
      w.setGlyph("arrow");
      await this.move(w, r.x + r.w / 2, r.y + r.h / 2, 220);
      this.ripple(w.x, w.y, w.b.color);
      await sleep(120 / this.speed);
    } else {
      await sleep(140 / this.speed);
    }
    box.classList.add("sb-frame--out");
    setTimeout(() => box.remove(), 400);
  }

  private async typeIt(w: Worker, el: HTMLElement) {
    const tn = el.firstChild as Text;
    const full = tn.nodeValue ?? "";
    el.style.minHeight = `${el.getBoundingClientRect().height}px`; // no layout jump
    tn.nodeValue = "";
    el.dataset.sb = "drawing";

    const start = docRect(el);
    w.setGlyph("arrow");
    await this.move(w, start.x, start.y + Math.min(start.h, 40) / 2);
    if (this.cancelled) {
      tn.nodeValue = full;
      return;
    }
    w.setGlyph("ibeam");

    const caret = document.createElement("div");
    caret.className = "sb-caret";
    caret.style.setProperty("--c", w.b.color);
    this.layer.appendChild(caret);

    const range = document.createRange();
    const perChar = Math.max(14, Math.min(42, 900 / full.length)) / this.speed;
    for (let i = 1; i <= full.length && !this.cancelled; i++) {
      tn.nodeValue = full.slice(0, i);
      range.setStart(tn, i - 1);
      range.setEnd(tn, i);
      const rects = range.getClientRects();
      const cr = rects[rects.length - 1];
      if (cr) {
        caret.style.transform = `translate3d(${cr.right + scrollX + 1}px, ${cr.top + scrollY}px, 0)`;
        caret.style.height = `${cr.height}px`;
        w.x = cr.right + scrollX + 4;
        w.y = cr.top + scrollY + cr.height / 2;
        w.place();
      }
      await sleep(full[i - 1] === " " ? perChar * 0.6 : perChar);
    }
    tn.nodeValue = full; // exactly what React rendered
    await sleep(160 / this.speed);
    caret.remove();
  }

  private async dragBar(w: Worker, el: HTMLElement) {
    const fill = el.firstElementChild as HTMLElement | null;
    const r = docRect(el);
    w.setGlyph("arrow");
    await this.move(w, r.x, r.y + r.h / 2);
    if (this.cancelled || !fill) return;
    w.setGlyph("resize");

    const original = fill.style.width;
    const target = parseFloat(original) || 0;
    el.dataset.sb = "drawing";
    fill.style.width = "0%";
    await this.tween(Math.max(260, target * 7) / this.speed, easeOut, (t) => {
      const p = target * t;
      fill.style.width = `${p}%`;
      w.x = r.x + (r.w * p) / 100;
      w.place();
    });
    fill.style.width = original;
    await sleep(100 / this.speed);
  }

  private ripple(x: number, y: number, color: string) {
    const d = document.createElement("div");
    d.className = "sb-ripple";
    d.style.left = `${x}px`;
    d.style.top = `${y}px`;
    d.style.setProperty("--c", color);
    this.layer.appendChild(d);
    setTimeout(() => d.remove(), 600);
  }
}
