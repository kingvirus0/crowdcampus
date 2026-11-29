"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Swarm, type Builder } from "./engine";
import { FollowSwarm } from "./follow";
import "./swarm.css";
import { PLAYED_KEY, readBuildMode } from "@/lib/boot";

export const REPLAY_EVENT = "cc-swarm-replay";
export const CREW_TOGGLE_EVENT = "cc-crew-toggle";
export const CREW_OFF_KEY = "cc-crew-off";

// The crew: students and backers from the campuses on the board.
// The first six build the page; all ten then swarm around your pointer.
const CREW: Builder[] = [
  { name: "Aisha · FUTMinna", color: "#0e7c5a" },
  { name: "Tunde · UNILAG", color: "#1d5fbf" },
  { name: "Maryam · ABU", color: "#6d3fc0" },
  { name: "backer", color: "#d9480f" },
  { name: "Chiamaka · UI", color: "#c2255c" },
  { name: "Emeka · UNN", color: "#0b7285" },
  { name: "alumni", color: "#5c940d" },
  { name: "Samuel · OAU", color: "#9c36b5" },
  { name: "mentor", color: "#e8590c" },
  { name: "Zainab · BUK", color: "#1971c2" },
];
const BUILDERS = CREW.slice(0, 6);


type Phase = "building" | "waiting" | "done" | null;

function crewOff() {
  try {
    return localStorage.getItem(CREW_OFF_KEY) === "1";
  } catch {
    return false;
  }
}

export function SwarmBuild() {
  const swarm = useRef<Swarm | null>(null);
  const follow = useRef<FollowSwarm | null>(null);
  const seeded = useRef(false);
  const [phase, setPhase] = useState<Phase>(null);
  const [crewOn, setCrewOn] = useState(true);
  const pathname = usePathname();
  const firstPath = useRef(pathname);

  const pendingNav = useRef(false);

  const run = useCallback((speed = 1) => {
    swarm.current?.destroy();
    try {
      sessionStorage.setItem(PLAYED_KEY, "1");
    } catch {
      /* storage blocked: it just replays next visit */
    }
    seeded.current = false;
    const s = new Swarm(BUILDERS, { onPhase: setPhase, speed });
    swarm.current = s;
    s.start();
  }, []);

  // Mount: follow flock (pointer devices only) + the build if the boot script asked for it.
  useEffect(() => {
    const canFollow =
      matchMedia("(hover: hover) and (pointer: fine)").matches &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (canFollow) follow.current = new FollowSwarm(CREW);
    setCrewOn(!crewOff());

    if (document.documentElement.classList.contains("sb-run")) run();
    else setPhase("done");

    const replay = () => {
      swarm.current?.destroy(); // finish any old run first, or it would mark the page built
      swarm.current = null;
      document.querySelectorAll<HTMLElement>("[data-build]").forEach((el) => delete el.dataset.sb);
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      run();
    };
    const toggle = () => setCrewOn((on) => {
      try {
        localStorage.setItem(CREW_OFF_KEY, on ? "1" : "0");
      } catch {
        /* preference just won't persist */
      }
      return !on;
    });
    // Rebuild every page: when an internal link is clicked, hide the next page's
    // buildable parts *before* Next renders it, so it never flashes up finished.
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const onClick = (e: MouseEvent) => {
      if (reduced || readBuildMode() !== "every") return;
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname === location.pathname) return;
      swarm.current?.destroy();
      swarm.current = null;
      document.documentElement.classList.add("sb-run");
      pendingNav.current = true;
      // Failsafe: if navigation doesn't happen, show the page normally.
      setTimeout(() => {
        if (pendingNav.current) {
          pendingNav.current = false;
          document.documentElement.classList.remove("sb-run");
        }
      }, 4000);
    };
    document.addEventListener("click", onClick, true);
    window.addEventListener(REPLAY_EVENT, replay);
    window.addEventListener(CREW_TOGGLE_EVENT, toggle);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener(REPLAY_EVENT, replay);
      window.removeEventListener(CREW_TOGGLE_EVENT, toggle);
      swarm.current?.destroy();
      follow.current?.destroy();
    };
  }, [run]);

  // The flock steps aside while builders are working, then takes over from where they stand.
  useEffect(() => {
    const f = follow.current;
    if (!f) return;
    const idle = phase === "waiting" || phase === "done";
    if (idle && !seeded.current && swarm.current) {
      f.seed(swarm.current.positions());
      seeded.current = true;
    }
    f.setActive(idle && crewOn);
  }, [phase, crewOn]);

  // Client-side navigation: rebuild the new page (faster than a first visit),
  // or show it as-is if rebuilding is switched off.
  useEffect(() => {
    if (pathname === firstPath.current) return;
    firstPath.current = pathname;
    if (pendingNav.current) {
      pendingNav.current = false;
      // Let React commit the new page before the crew looks for its parts.
      requestAnimationFrame(() => run(1.6));
    } else {
      swarm.current?.destroy();
    }
  }, [pathname, run]);

  // "Waiting" = the visible part is built; the crew builds the rest on scroll.
  const [hint, setHint] = useState(false);
  useEffect(() => {
    if (phase !== "waiting") return;
    setHint(true);
    const t = setTimeout(() => setHint(false), 3500);
    return () => clearTimeout(t);
  }, [phase]);

  const visible = phase === "building" || (phase === "waiting" && hint);

  return (
    <div className={`sb-chip ${visible ? "" : "sb-chip--out"}`} role="status" aria-live="polite">
      <span className="sb-dots" aria-hidden>
        {CREW.slice(0, 4).map((c) => (
          <span key={c.name} style={{ background: c.color }} />
        ))}
      </span>
      <span>{phase === "waiting" ? "Scroll down — the crew builds as you go" : "Students are building this page"}</span>
      <button type="button" onClick={() => swarm.current?.skip()}>
        Skip <span className="opacity-60">Esc</span>
      </button>
    </div>
  );
}

export function ReplayBuildButton() {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(REPLAY_EVENT))}
      className="text-left hover:text-ink"
    >
      Replay the build ✦
    </button>
  );
}

export function CrewToggleButton() {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(CREW_TOGGLE_EVENT))}
      className="text-left hover:text-ink"
    >
      Toggle cursor crew
    </button>
  );
}
