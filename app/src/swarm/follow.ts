// Follow swarm: a flock of multiplayer cursors that hovers around the
// visitor's real pointer. Each cursor orbits its own slot (radius, speed,
// direction) around the pointer and reaches it with its own responsiveness,
// so the group trails, buzzes and spreads instead of clumping. Clicking
// scatters them.

import { GLYPHS } from "./engine";
import type { Builder } from "./engine";

interface Boid {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number; // orbit speed (rad/ms), sign = direction
  radius: number;
  grip: number; // how hard it pulls toward its slot
  phase: number;
  node: HTMLDivElement;
}

export class FollowSwarm {
  private layer: HTMLDivElement;
  private boids: Boid[] = [];
  private px = innerWidth / 2;
  private py = innerHeight / 2;
  private lastPx = this.px;
  private lastPy = this.py;
  private pointerSpeed = 0;
  private raf = 0;
  private last = performance.now();
  private active = false;

  private onMove = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    this.px = e.clientX;
    this.py = e.clientY;
  };
  private onDown = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    // Scatter: kick every cursor away from the click.
    for (const b of this.boids) {
      const dx = b.x - e.clientX;
      const dy = b.y - e.clientY;
      const d = Math.hypot(dx, dy) || 1;
      const kick = 9 + Math.random() * 8;
      b.vx += (dx / d) * kick;
      b.vy += (dy / d) * kick;
    }
  };

  constructor(crew: Builder[]) {
    this.layer = document.createElement("div");
    this.layer.className = "sf-layer";
    this.layer.setAttribute("aria-hidden", "true");
    document.body.appendChild(this.layer);

    crew.forEach((c, i) => {
      const node = document.createElement("div");
      node.className = "sf-cursor";
      node.innerHTML = GLYPHS.arrow(c.color);
      this.layer.appendChild(node);
      const a = (i / crew.length) * Math.PI * 2;
      this.boids.push({
        x: this.px + Math.cos(a) * 400,
        y: this.py + Math.sin(a) * 400,
        vx: 0,
        vy: 0,
        angle: a,
        spin: (0.00035 + Math.random() * 0.0005) * (i % 2 ? 1 : -1),
        radius: 46 + (i % 5) * 20 + Math.random() * 18,
        grip: 0.0016 + Math.random() * 0.0022,
        phase: Math.random() * Math.PI * 2,
        node,
      });
    });

    addEventListener("pointermove", this.onMove, { passive: true });
    addEventListener("pointerdown", this.onDown, { passive: true });
  }

  /** Start from given viewport positions (e.g. where the builders were). */
  seed(points: Array<{ x: number; y: number }>) {
    points.forEach((p, i) => {
      const b = this.boids[i];
      if (b) {
        b.x = p.x;
        b.y = p.y;
      }
    });
  }

  setActive(on: boolean) {
    if (on === this.active) return;
    this.active = on;
    this.layer.classList.toggle("sf-on", on);
    if (on) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.tick);
    } else {
      cancelAnimationFrame(this.raf);
    }
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    removeEventListener("pointermove", this.onMove);
    removeEventListener("pointerdown", this.onDown);
    this.layer.remove();
  }

  private tick = (now: number) => {
    const dt = Math.min(48, Math.max(1, now - this.last)); // ms, capped after tab switches
    this.last = now;
    const f = dt / 16.67;

    // Pointer speed (smoothed): fast movement pulls the orbit in so the swarm trails.
    const inst = Math.hypot(this.px - this.lastPx, this.py - this.lastPy) / f;
    this.pointerSpeed += (inst - this.pointerSpeed) * 0.15;
    this.lastPx = this.px;
    this.lastPy = this.py;
    const squeeze = 1 / (1 + this.pointerSpeed * 0.04);

    for (let i = 0; i < this.boids.length; i++) {
      const b = this.boids[i];
      b.angle += b.spin * dt;
      const wobble = 1 + 0.18 * Math.sin(now * 0.0011 + b.phase);
      const r = Math.max(30, b.radius * wobble * squeeze);
      const tx = this.px + Math.cos(b.angle) * r;
      const ty = this.py + Math.sin(b.angle) * r;

      let ax = (tx - b.x) * b.grip * dt;
      let ay = (ty - b.y) * b.grip * dt;

      // Separation: keep personal space from neighbours.
      for (let j = 0; j < this.boids.length; j++) {
        if (i === j) continue;
        const o = this.boids[j];
        const dx = b.x - o.x;
        const dy = b.y - o.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 900 && d2 > 0.01) {
          const d = Math.sqrt(d2);
          ax += (dx / d) * (30 - d) * 0.02 * f;
          ay += (dy / d) * (30 - d) * 0.02 * f;
        }
      }
      // Never sit on top of what the visitor is pointing at.
      const pdx = b.x - this.px;
      const pdy = b.y - this.py;
      const pd = Math.hypot(pdx, pdy);
      if (pd < 26 && pd > 0.01) {
        ax += (pdx / pd) * (26 - pd) * 0.06 * f;
        ay += (pdy / pd) * (26 - pd) * 0.06 * f;
      }

      const damp = Math.pow(0.86, f);
      b.vx = (b.vx + ax) * damp;
      b.vy = (b.vy + ay) * damp;
      const sp = Math.hypot(b.vx, b.vy);
      const max = 26;
      if (sp > max) {
        b.vx = (b.vx / sp) * max;
        b.vy = (b.vy / sp) * max;
      }
      b.x += b.vx * f;
      b.y += b.vy * f;
      b.node.style.transform = `translate3d(${b.x}px, ${b.y}px, 0)`;
    }
    if (this.active) this.raf = requestAnimationFrame(this.tick);
  };
}
