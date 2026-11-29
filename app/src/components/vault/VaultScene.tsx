"use client";

// CrowdCampus escrow vault, in 3D.
//
// One loop per milestone (three milestones, then a reset):
//   1. Backer orbs circle the vault on glowing trails and drop coins into the slot (funding).
//   2. Three vote lights on the door turn green one by one (backers approve).
//   3. The locking wheel spins, the door swings open, and that milestone's tranche
//      flies out and stacks on the student team's platform (release).
// Behind it a ring of blocks lights up as each "transaction" lands: the chain.
// Colours come from the active site theme. Drag to rotate.

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Environment, Float, Html, Lightformer, Line, OrbitControls, RoundedBox, Sparkles, Trail } from "@react-three/drei";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import * as THREE from "three";

const THEME_EVENT = "cc-theme-change";

type Palette = Record<"brand" | "ink" | "muted" | "line" | "card" | "night" | "amber" | "sky" | "violet" | "paper", string> & { dark: boolean };

function readPalette(): Palette {
  const s = getComputedStyle(document.documentElement);
  const v = (n: string) => s.getPropertyValue(`--color-${n}`).trim() || "#888";
  const paper = v("paper");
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
    paper,
    dark: new THREE.Color(paper).getHSL({ h: 0, s: 0, l: 0 }).l < 0.4,
  };
}

function usePalette() {
  const [p, setP] = useState<Palette | null>(null);
  useEffect(() => {
    setP(readPalette());
    const on = () => requestAnimationFrame(() => setP(readPalette()));
    window.addEventListener(THEME_EVENT, on);
    return () => window.removeEventListener(THEME_EVENT, on);
  }, []);
  return p;
}

// ---------------------------------------------------------------- timeline
const CYCLE = 6.5; // seconds per milestone
const SHARES = [0.5, 0.3, 0.2];
const STEPS = SHARES.length + 1; // three releases, then the vault refills
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (t: number) => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};
const window01 = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));

function timeline(elapsed: number) {
  const step = Math.floor(elapsed / CYCLE) % STEPS;
  const local = (elapsed % CYCLE) / CYCLE;
  const releasing = step < SHARES.length;
  const open = releasing ? smooth(window01(local, 0.55, 0.66)) * (1 - smooth(window01(local, 0.84, 0.95))) : 0;
  return { step, local, releasing, open };
}

// Vault geometry
const W = 2.4;
const H = 2.6;
const D = 2.0;
const T = 0.12; // wall thickness
const SLOT: [number, number, number] = [0, H / 2 + 0.02, 0.1];
const PAD: [number, number, number] = [3.2, -1.22, 0.5];
const INGOT_W = [1.7, 1.3, 1.0];
const INGOT_H = 0.34;
const ingotHome = (k: number): [number, number, number] => [0, -H / 2 + T + INGOT_H / 2 + (SHARES.length - 1 - k) * (INGOT_H + 0.06), -0.1];
const ingotPad = (k: number): [number, number, number] => [PAD[0], PAD[1] + 0.12 + k * 0.2, PAD[2]];

// ---------------------------------------------------------------- parts
function Shell({ metal }: { metal: THREE.Color }) {
  const mat = <meshStandardMaterial color={metal} metalness={0.85} roughness={0.32} />;
  return (
    <group>
      <RoundedBox args={[W, H, T]} radius={0.04} position={[0, 0, -D / 2 + T / 2]}>{mat}</RoundedBox>
      <RoundedBox args={[T, H, D]} radius={0.04} position={[-W / 2 + T / 2, 0, 0]}>{mat}</RoundedBox>
      <RoundedBox args={[T, H, D]} radius={0.04} position={[W / 2 - T / 2, 0, 0]}>{mat}</RoundedBox>
      <RoundedBox args={[W, T, D]} radius={0.04} position={[0, H / 2 - T / 2, 0]}>{mat}</RoundedBox>
      <RoundedBox args={[W, T, D]} radius={0.04} position={[0, -H / 2 + T / 2, 0]}>{mat}</RoundedBox>
      {/* coin slot */}
      <mesh position={SLOT}>
        <boxGeometry args={[0.75, 0.02, 0.16]} />
        <meshStandardMaterial color="#05070a" />
      </mesh>
      {/* feet */}
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}${sz}`} position={[sx * (W / 2 - 0.25), -H / 2 - 0.08, sz * (D / 2 - 0.25)]}>
            <cylinderGeometry args={[0.12, 0.15, 0.16, 16]} />
            <meshStandardMaterial color={metal} metalness={0.9} roughness={0.3} />
          </mesh>
        ))
      )}
    </group>
  );
}

function Door({ metal, palette, still }: { metal: THREE.Color; palette: Palette; still: boolean }) {
  const hinge = useRef<THREE.Group>(null);
  const wheel = useRef<THREE.Group>(null);
  const lights = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const dim = useMemo(() => new THREE.Color(palette.night), [palette.night]);
  const on = useMemo(() => new THREE.Color(palette.brand), [palette.brand]);
  const darkMetal = useMemo(() => metal.clone().lerp(new THREE.Color("#0b0f14"), 0.45), [metal]);

  useFrame(({ clock }) => {
    const t = still ? CYCLE * 0.62 : clock.elapsedTime;
    const { local, releasing, open } = timeline(t);
    if (hinge.current) hinge.current.rotation.y = -1.75 * open;
    if (wheel.current) wheel.current.rotation.z = releasing ? -Math.PI * 2 * smooth(window01(local, 0.46, 0.58)) : 0;
    lights.current.forEach((m, i) => {
      if (!m) return;
      const lit = releasing && local > 0.3 + i * 0.06 && local < 0.94 ? 1 : 0;
      m.color.copy(dim).lerp(on, lit);
      m.emissive.copy(on);
      m.emissiveIntensity = lit * 2.2;
    });
  });

  const bolts = Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2);
  return (
    <group ref={hinge} position={[-W / 2, 0, D / 2]}>
      <group position={[W / 2, 0, 0.08]}>
        <RoundedBox args={[W, H, 0.16]} radius={0.06} smoothness={4}>
          <meshStandardMaterial color={metal} metalness={0.9} roughness={0.25} />
        </RoundedBox>
        {/* raised rim + bolts */}
        <mesh position={[0, 0, 0.09]}>
          <torusGeometry args={[0.92, 0.045, 16, 64]} />
          <meshStandardMaterial color={darkMetal} metalness={0.95} roughness={0.2} />
        </mesh>
        {bolts.map((a, i) => (
          <mesh key={i} position={[Math.cos(a) * 0.78, Math.sin(a) * 0.78, 0.1]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.045, 0.045, 0.05, 12]} />
            <meshStandardMaterial color={darkMetal} metalness={1} roughness={0.15} />
          </mesh>
        ))}
        {/* locking wheel */}
        <group ref={wheel} position={[0, 0, 0.16]}>
          <mesh>
            <torusGeometry args={[0.4, 0.04, 16, 48]} />
            <meshStandardMaterial color={palette.brand} metalness={0.7} roughness={0.25} />
          </mesh>
          {[0, 1, 2].map((i) => (
            <mesh key={i} rotation={[0, 0, (i * Math.PI) / 3]}>
              <boxGeometry args={[0.8, 0.05, 0.05]} />
              <meshStandardMaterial color={darkMetal} metalness={0.9} roughness={0.2} />
            </mesh>
          ))}
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.1, 0.1, 0.08, 24]} />
            <meshStandardMaterial color={palette.brand} metalness={0.6} roughness={0.3} />
          </mesh>
        </group>
        {/* vote lights */}
        {[-0.35, 0, 0.35].map((x, i) => (
          <mesh key={i} position={[x, H / 2 - 0.22, 0.1]}>
            <sphereGeometry args={[0.06, 16, 16]} />
            <meshStandardMaterial ref={(m) => (lights.current[i] = m)} roughness={0.3} />
          </mesh>
        ))}
        {/* handle */}
        <mesh position={[W / 2 - 0.22, 0, 0.12]}>
          <boxGeometry args={[0.07, 0.6, 0.07]} />
          <meshStandardMaterial color={darkMetal} metalness={1} roughness={0.2} />
        </mesh>
      </group>
    </group>
  );
}

function Ingots({ palette, still }: { palette: Palette; still: boolean }) {
  const refs = useRef<Array<THREE.Group | null>>([]);
  const mats = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const glow = useRef<THREE.PointLight>(null);

  useFrame(({ clock }) => {
    const t = still ? CYCLE * 0.72 : clock.elapsedTime;
    const { step, local, releasing, open } = timeline(t);
    if (glow.current) glow.current.intensity = 6 * open;
    refs.current.forEach((g, k) => {
      const m = mats.current[k];
      if (!g || !m) return;
      const home = ingotHome(k);
      const pad = ingotPad(k);
      let pos = home;
      let s = 1;
      let fly = 0;
      if (!releasing) {
        // Refill: bars drop back into the vault, staggered.
        const r = smooth(window01(local, 0.2 + k * 0.12, 0.55 + k * 0.12));
        pos = [home[0], home[1] + (1 - r) * 2.4, home[2]];
        s = Math.max(0.01, r);
      } else if (k < step) {
        pos = pad;
        s = 0.42;
      } else if (k === step) {
        fly = smooth(window01(local, 0.62, 0.86));
        const out: [number, number, number] = [0.4, home[1] + 0.2, D / 2 + 0.9];
        // Quadratic arc: vault → out of the door → onto the team pad.
        const u = 1 - fly;
        const a = fly < 0.0001 ? home : null;
        pos = a ?? [
          u * u * home[0] + 2 * u * fly * out[0] + fly * fly * pad[0],
          u * u * home[1] + 2 * u * fly * (out[1] + 1.2) + fly * fly * pad[1],
          u * u * home[2] + 2 * u * fly * out[2] + fly * fly * pad[2],
        ];
        s = 1 - fly * 0.58;
      }
      g.position.set(pos[0], pos[1], pos[2]);
      g.scale.setScalar(s);
      g.rotation.y = fly * Math.PI * 0.5;
      m.emissiveIntensity = 0.35 + fly * 1.6 + (k === step && releasing ? open * 0.6 : 0);
    });
  });

  return (
    <>
      <pointLight ref={glow} position={[0, 0, 0.3]} color={palette.brand} distance={4} intensity={0} />
      {SHARES.map((_, k) => (
        <group key={k} ref={(g) => (refs.current[k] = g)}>
          <RoundedBox args={[INGOT_W[k], INGOT_H, 0.9]} radius={0.05} smoothness={3}>
            <meshStandardMaterial ref={(m) => (mats.current[k] = m)} color={palette.brand} emissive={palette.brand} metalness={0.55} roughness={0.25} />
          </RoundedBox>
        </group>
      ))}
    </>
  );
}

function Coins({ palette, still }: { palette: Palette; still: boolean }) {
  const N = 8;
  const refs = useRef<Array<THREE.Mesh | null>>([]);
  const starts = useMemo(() => Array.from({ length: N }, (_, k) => {
    const a = (k / N) * Math.PI * 2;
    return new THREE.Vector3(Math.cos(a) * 3.2, 1.2 + (k % 3) * 0.5, Math.sin(a) * 2.2);
  }), []);
  const target = useMemo(() => new THREE.Vector3(...SLOT), []);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }) => {
    const t = still ? CYCLE * 0.15 : clock.elapsedTime;
    const { local, releasing } = timeline(t);
    refs.current.forEach((m, k) => {
      if (!m) return;
      const p = window01(local, 0.02 + k * 0.035, 0.22 + k * 0.035);
      m.visible = releasing && p > 0 && p < 1;
      // Arc from a backer's spot up and over into the slot.
      const s = starts[k];
      const ctrl = tmp.set((s.x + target.x) / 2, Math.max(s.y, target.y) + 1.4, (s.z + target.z) / 2);
      const u = 1 - p;
      m.position.set(
        u * u * s.x + 2 * u * p * ctrl.x + p * p * target.x,
        u * u * s.y + 2 * u * p * ctrl.y + p * p * target.y,
        u * u * s.z + 2 * u * p * ctrl.z + p * p * target.z
      );
      m.rotation.set(p * 9 + k, p * 5, Math.PI / 2);
    });
  });
  return (
    <>
      {starts.map((_, k) => (
        <mesh key={k} ref={(m) => (refs.current[k] = m)}>
          <cylinderGeometry args={[0.13, 0.13, 0.035, 28]} />
          <meshStandardMaterial color={palette.amber} emissive={palette.amber} emissiveIntensity={0.35} metalness={0.9} roughness={0.2} />
        </mesh>
      ))}
    </>
  );
}

function Backers({ palette, still }: { palette: Palette; still: boolean }) {
  const colors = [palette.brand, palette.sky, palette.violet, palette.amber, palette.brand, palette.sky];
  const refs = useRef<Array<THREE.Mesh | null>>([]);
  useFrame(({ clock }) => {
    const t = still ? 1 : clock.elapsedTime;
    refs.current.forEach((m, k) => {
      if (!m) return;
      const r = 3.1 + (k % 3) * 0.35;
      const a = t * (0.32 + (k % 3) * 0.06) * (k % 2 ? 1 : -1) + (k / colors.length) * Math.PI * 2;
      m.position.set(Math.cos(a) * r, 0.6 + Math.sin(t * 0.8 + k) * 0.7 + (k % 2) * 0.4, Math.sin(a) * r * 0.7);
    });
  });
  return (
    <>
      {colors.map((c, k) => (
        <Trail key={k} width={0.55} length={2.4} decay={1.4} color={c} attenuation={(w) => w * w}>
          <mesh ref={(m) => (refs.current[k] = m)}>
            <sphereGeometry args={[0.085, 16, 16]} />
            <meshStandardMaterial color={c} emissive={c} emissiveIntensity={1.4} />
          </mesh>
        </Trail>
      ))}
    </>
  );
}

/** A ring of blocks behind the vault; the newest "block" lights up on each event. */
function Chain({ palette, still }: { palette: Palette; still: boolean }) {
  const N = 16;
  const R = 4.6;
  const group = useRef<THREE.Group>(null);
  const mats = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const points = useMemo(
    () => Array.from({ length: N + 1 }, (_, i) => {
      const a = (i / N) * Math.PI * 2;
      return new THREE.Vector3(Math.cos(a) * R, 0, Math.sin(a) * R);
    }),
    []
  );
  useFrame(({ clock }) => {
    const t = still ? 0 : clock.elapsedTime;
    if (group.current) group.current.rotation.y = t * 0.05;
    const head = Math.floor(t / (CYCLE / 4)) % N; // a new block roughly every event
    mats.current.forEach((m, i) => {
      if (!m) return;
      const age = (head - i + N) % N;
      m.emissiveIntensity = age === 0 ? 2.4 : Math.max(0, 0.9 - age * 0.18);
    });
  });
  return (
    <group ref={group} position={[0, -0.6, 0]} rotation={[0.12, 0, 0]}>
      <Line points={points} color={palette.brand} transparent opacity={0.35} lineWidth={1} />
      {points.slice(0, N).map((p, i) => (
        <mesh key={i} position={p} rotation={[0.4, i, 0.2]}>
          <boxGeometry args={[0.22, 0.22, 0.22]} />
          <meshStandardMaterial ref={(m) => (mats.current[i] = m)} color={palette.night} emissive={palette.brand} emissiveIntensity={0.2} metalness={0.6} roughness={0.3} />
        </mesh>
      ))}
    </group>
  );
}

function TeamPad({ palette }: { palette: Palette }) {
  return (
    <group position={PAD}>
      <mesh position={[0, -0.04, 0]}>
        <cylinderGeometry args={[0.72, 0.78, 0.1, 48]} />
        <meshStandardMaterial color={palette.card} metalness={0.3} roughness={0.5} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <torusGeometry args={[0.72, 0.025, 12, 64]} />
        <meshStandardMaterial color={palette.brand} emissive={palette.brand} emissiveIntensity={1.6} />
      </mesh>
      {/* mortarboard: the student team */}
      <Float speed={2} rotationIntensity={0.3} floatIntensity={0.4}>
        <group position={[0, 1.05, 0]}>
          <mesh rotation={[0, Math.PI / 4, 0]}>
            <boxGeometry args={[0.55, 0.04, 0.55]} />
            <meshStandardMaterial color={palette.night} metalness={0.3} roughness={0.5} />
          </mesh>
          <mesh position={[0, -0.1, 0]}>
            <cylinderGeometry args={[0.16, 0.18, 0.18, 24]} />
            <meshStandardMaterial color={palette.night} metalness={0.3} roughness={0.5} />
          </mesh>
          <mesh position={[0.2, -0.08, 0.2]}>
            <sphereGeometry args={[0.035, 12, 12]} />
            <meshStandardMaterial color={palette.amber} emissive={palette.amber} emissiveIntensity={0.8} />
          </mesh>
        </group>
      </Float>
    </group>
  );
}

function Scene({ palette, still }: { palette: Palette; still: boolean }) {
  const metal = useMemo(
    () => new THREE.Color(palette.dark ? "#8d99a8" : "#b9c3ce").lerp(new THREE.Color(palette.night), palette.dark ? 0.15 : 0.2),
    [palette.dark, palette.night]
  );
  const sway = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (sway.current && !still) sway.current.rotation.y = Math.sin(clock.elapsedTime * 0.25) * 0.12;
  });
  const label = "pointer-events-none select-none whitespace-nowrap rounded-full border border-line bg-card/90 px-2.5 py-1 text-[11px] font-semibold text-ink-soft shadow-sm";
  return (
    <>
      {/* The bloom pass renders opaque, so paint the page colour behind the scene to blend in. */}
      {!still && <color attach="background" args={[palette.paper]} />}
      <ambientLight intensity={palette.dark ? 0.35 : 0.6} />
      <directionalLight position={[5, 8, 6]} intensity={palette.dark ? 1.6 : 2.2} />
      <directionalLight position={[-6, 3, -4]} intensity={0.6} color={palette.sky} />
      <Environment resolution={256}>
        <Lightformer intensity={2} position={[0, 5, -5]} scale={[10, 3, 1]} />
        <Lightformer intensity={1.2} position={[-5, 1, 2]} scale={[3, 6, 1]} rotation-y={Math.PI / 2} />
        <Lightformer intensity={1.2} color={palette.brand} position={[5, 0, 3]} scale={[3, 4, 1]} rotation-y={-Math.PI / 2} />
      </Environment>

      <group position={[-0.7, 0.1, 0]}>
        <group ref={sway}>
          <Shell metal={metal} />
          <Door metal={metal} palette={palette} still={still} />
          <Ingots palette={palette} still={still} />
          <Coins palette={palette} still={still} />
          <TeamPad palette={palette} />
          <Html position={[0, H / 2 + 0.55, 0]} center>
            <span className={label}>Escrow vault</span>
          </Html>
          <Html position={[PAD[0], PAD[1] + 1.75, PAD[2]]} center>
            <span className={label}>Student team</span>
          </Html>
        </group>
        <Backers palette={palette} still={still} />
        <Chain palette={palette} still={still} />
        <Sparkles count={40} scale={[9, 4, 7]} size={2.2} speed={still ? 0 : 0.35} color={palette.brand} opacity={0.6} />
        <ContactShadows position={[0, -H / 2 - 0.17, 0]} opacity={palette.dark ? 0.55 : 0.35} scale={12} blur={2.6} far={3.5} resolution={512} />
      </group>

      <OrbitControls
        enablePan={false}
        enableZoom={false}
        enableDamping
        minPolarAngle={1.0}
        maxPolarAngle={1.62}
        minAzimuthAngle={-0.9}
        maxAzimuthAngle={0.9}
        rotateSpeed={0.6}
      />
      {!still && (
        <EffectComposer multisampling={4}>
          <Bloom mipmapBlur intensity={palette.dark ? 0.9 : 0.5} luminanceThreshold={palette.dark ? 0.55 : 0.85} luminanceSmoothing={0.2} />
        </EffectComposer>
      )}
    </>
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
    <div ref={wrap} className="h-full w-full cursor-grab active:cursor-grabbing">
      {palette && (
        <Canvas
          dpr={[1, 1.75]}
          camera={{ position: [5.6, 3.1, 8.6], fov: 34 }}
          frameloop={visible && !still ? "always" : "demand"}
          gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
          fallback={<VaultFallback />}
          aria-label="3D escrow vault: backers fund it, backers vote, and each approved milestone's share flies out to the student team"
        >
          <Scene palette={palette} still={still} />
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
