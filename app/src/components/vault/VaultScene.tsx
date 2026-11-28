"use client";

// The escrow vault, in 3D. A glass vault holds three tranche slabs (50/30/20).
// Backer orbs circle it and drop coins in; then the top slab glows (vote
// passes), slides out to the team pad, and the next one takes its turn.
// Colours come from the active theme's CSS variables.

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Edges, RoundedBox } from "@react-three/drei";
import * as THREE from "three";

const THEME_EVENT = "cc-theme-change";

type Palette = Record<"brand" | "ink" | "muted" | "line" | "card" | "night" | "amber" | "sky" | "violet", string>;

function readPalette(): Palette {
  const s = getComputedStyle(document.documentElement);
  const v = (n: string) => s.getPropertyValue(`--color-${n}`).trim() || "#888";
  return {
    brand: v("brand"),
    ink: v("ink"),
    muted: v("muted"),
    line: v("line"),
    card: v("card"),
    night: v("night"),
    amber: v("amber"),
    sky: v("sky"),
    violet: v("violet"),
  };
}

function usePalette() {
  const [p, setP] = useState<Palette | null>(null);
  useEffect(() => {
    setP(readPalette());
    // The theme attribute flips before paint; read on the next frame.
    const on = () => requestAnimationFrame(() => setP(readPalette()));
    window.addEventListener(THEME_EVENT, on);
    return () => window.removeEventListener(THEME_EVENT, on);
  }, []);
  return p;
}

// Tranche layout: heights proportional to shares, released top first.
const SLABS = [
  { share: 0.5, h: 1.1 },
  { share: 0.3, h: 0.66 },
  { share: 0.2, h: 0.44 },
];
const GAP = 0.08;
const STACK_BOTTOM = -1.25;
const CYCLE = 5.2; // seconds per milestone
const SEQUENCE = SLABS.length + 1; // three releases, then the vault refills

function slabRestY(i: number) {
  // Slab 0 is the top of the stack.
  let y = STACK_BOTTOM;
  for (let k = SLABS.length - 1; k > i; k--) y += SLABS[k].h + GAP;
  return y + SLABS[i].h / 2;
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

function Slab({ i, palette, still }: { i: number; palette: Palette; still: boolean }) {
  const ref = useRef<THREE.Group>(null);
  const mat = useRef<THREE.MeshStandardMaterial>(null);
  const restY = slabRestY(i);
  const { h } = SLABS[i];
  const brand = useMemo(() => new THREE.Color(palette.brand), [palette.brand]);
  // Locked slabs: a step toward the text colour from the card colour, visible in every theme.
  const locked = useMemo(() => new THREE.Color(palette.card).lerp(new THREE.Color(palette.ink), 0.38), [palette.card, palette.ink]);

  useFrame(({ clock }) => {
    const g = ref.current;
    const m = mat.current;
    if (!g || !m) return;
    const t = still ? 0 : clock.elapsedTime;
    const step = Math.floor(t / CYCLE) % SEQUENCE; // which milestone is in play
    const local = (t % CYCLE) / CYCLE; // 0..1 within the step

    let x = 0;
    let y = restY;
    let glow = 0;
    let scale = 1;
    let opacity = 1;

    if (step === SLABS.length) {
      // Refill: every slab drops back in from above, staggered.
      const k = smooth(clamp01((local - i * 0.12) / 0.5));
      y = restY + (1 - k) * 3.2;
      opacity = k;
    } else if (i < step) {
      opacity = 0; // already released
    } else if (i === step) {
      const vote = clamp01((local - 0.28) / 0.22); // glow up: vote passes
      const fly = smooth(clamp01((local - 0.52) / 0.36)); // slide to the team pad
      glow = Math.sin(vote * Math.PI * 0.5) * (1 - fly * 0.6);
      x = fly * 3.1;
      y = restY + Math.sin(fly * Math.PI) * 0.9 + fly * (-1.05 - restY);
      scale = 1 - fly * 0.55;
      opacity = 1 - clamp01((local - 0.86) / 0.14);
    } else {
      // Locked slabs settle down as the stack below empties.
      y = restY;
    }

    g.position.set(x, y, 0);
    g.scale.setScalar(scale);
    m.color.copy(locked).lerp(brand, glow * 0.85);
    m.emissive.copy(brand);
    m.emissiveIntensity = glow * 0.9;
    m.opacity = opacity;
    g.visible = opacity > 0.01;
  });

  return (
    <group ref={ref}>
      <RoundedBox args={[2.1, h, 1.3]} radius={0.06} smoothness={3}>
        <meshStandardMaterial ref={mat} transparent roughness={0.35} metalness={0.25} />
        <Edges color={palette.brand} threshold={20} />
      </RoundedBox>
    </group>
  );
}

function Coins({ palette, still }: { palette: Palette; still: boolean }) {
  const N = 7;
  const refs = useRef<Array<THREE.Mesh | null>>([]);
  useFrame(({ clock }) => {
    const t = still ? 0 : clock.elapsedTime;
    const step = Math.floor(t / CYCLE) % SEQUENCE;
    refs.current.forEach((m, k) => {
      if (!m) return;
      // Coins fall during the first part of each step (backers funding).
      const local = ((t + k * 0.37) % 1.6) / 1.6;
      const active = step !== SLABS.length && !still;
      m.visible = active && local < 0.9;
      const a = k * 2.4;
      m.position.set(Math.cos(a) * 0.55, 2.4 - local * 2.6, Math.sin(a) * 0.35);
      m.rotation.set(local * 6 + k, local * 4, 0);
      const s = local > 0.75 ? 1 - (local - 0.75) / 0.15 : 1;
      m.scale.setScalar(Math.max(0.01, s));
    });
  });
  return (
    <>
      {Array.from({ length: N }, (_, k) => (
        <mesh key={k} ref={(el) => (refs.current[k] = el)}>
          <cylinderGeometry args={[0.13, 0.13, 0.04, 20]} />
          <meshStandardMaterial color={palette.amber} metalness={0.7} roughness={0.25} emissive={palette.amber} emissiveIntensity={0.15} />
        </mesh>
      ))}
    </>
  );
}

function Backers({ palette, still }: { palette: Palette; still: boolean }) {
  const colors = [palette.brand, palette.sky, palette.violet, palette.amber];
  const N = 10;
  const refs = useRef<Array<THREE.Mesh | null>>([]);
  useFrame(({ clock }) => {
    const t = still ? 0 : clock.elapsedTime;
    refs.current.forEach((m, k) => {
      if (!m) return;
      const r = 2.5 + (k % 3) * 0.35;
      const a = t * (0.25 + (k % 4) * 0.05) * (k % 2 ? 1 : -1) + (k / N) * Math.PI * 2;
      m.position.set(Math.cos(a) * r, 0.2 + Math.sin(t * 0.9 + k) * 0.6 + (k % 3) * 0.3, Math.sin(a) * r * 0.6);
    });
  });
  return (
    <>
      {Array.from({ length: N }, (_, k) => (
        <mesh key={k} ref={(el) => (refs.current[k] = el)}>
          <sphereGeometry args={[0.09, 16, 16]} />
          <meshStandardMaterial color={colors[k % colors.length]} emissive={colors[k % colors.length]} emissiveIntensity={0.5} />
        </mesh>
      ))}
    </>
  );
}

function Rig({ children, still }: { children: React.ReactNode; still: boolean }) {
  const g = useRef<THREE.Group>(null);
  const { pointer } = useThree();
  useFrame(({ clock }, dt) => {
    if (!g.current) return;
    const t = still ? 0 : clock.elapsedTime;
    const ty = -0.45 + Math.sin(t * 0.25) * 0.12 + (still ? 0 : pointer.x * 0.35);
    const tx = 0.08 + (still ? 0 : -pointer.y * 0.12);
    const k = 1 - Math.pow(0.002, dt);
    g.current.rotation.y += (ty - g.current.rotation.y) * k;
    g.current.rotation.x += (tx - g.current.rotation.x) * k;
  });
  return <group ref={g}>{children}</group>;
}

function Vault({ palette, still }: { palette: Palette; still: boolean }) {
  return (
    <Rig still={still}>
      {/* plinth */}
      <mesh position={[0, -1.42, 0]} receiveShadow>
        <cylinderGeometry args={[1.9, 2.0, 0.16, 64]} />
        <meshStandardMaterial color={palette.card} roughness={0.8} />
      </mesh>
      {/* glass vault */}
      <RoundedBox args={[2.5, 3.0, 1.7]} radius={0.12} smoothness={4} position={[0, 0.2, 0]}>
        <meshPhysicalMaterial color={palette.brand} transparent opacity={0.08} roughness={0.1} metalness={0.1} depthWrite={false} />
        <Edges color={palette.brand} threshold={15} lineWidth={1.6} />
      </RoundedBox>
      {SLABS.map((_, i) => (
        <Slab key={i} i={i} palette={palette} still={still} />
      ))}
      <Coins palette={palette} still={still} />
      {/* team pad */}
      <mesh position={[3.0, -1.42, 0]}>
        <cylinderGeometry args={[0.55, 0.6, 0.1, 48]} />
        <meshStandardMaterial color={palette.brand} emissive={palette.brand} emissiveIntensity={0.25} roughness={0.5} />
      </mesh>
      <Backers palette={palette} still={still} />
    </Rig>
  );
}

export default function VaultScene() {
  const palette = usePalette();
  const wrap = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const [still, setStill] = useState(false);

  useEffect(() => {
    setStill(matchMedia("(prefers-reduced-motion: reduce)").matches);
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={wrap} className="h-full w-full">
      {palette && (
        <Canvas
          dpr={[1, 2]}
          camera={{ position: [5.2, 3.0, 9.4], fov: 33 }}
          frameloop={visible && !still ? "always" : "demand"}
          gl={{ antialias: true, alpha: true }}
          fallback={<VaultFallback />}
          aria-label="Animated escrow vault: backers fund it, and each milestone's share is released to the team after a vote"
        >
          <ambientLight intensity={0.75} />
          <directionalLight position={[4, 6, 5]} intensity={1.6} />
          <directionalLight position={[-5, 2, -3]} intensity={0.5} color={palette.sky} />
          <group position={[-0.85, 0.15, 0]}>
            <Vault palette={palette} still={still} />
          </group>
        </Canvas>
      )}
    </div>
  );
}

export function VaultFallback() {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <div className="h-40 w-32 rounded-xl border-2 border-brand/60 bg-brand-soft/40" />
    </div>
  );
}
