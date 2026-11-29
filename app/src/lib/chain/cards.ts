import "server-only";
import type { Category, MilestoneStatus, Project } from "@/lib/types";
import { CATEGORIES } from "@/lib/types";
import { uiStatus } from "./program";
import { listLiveProjects, type LiveProject } from "./store";

// Illustrative photo per category for live projects (same licensed photos as the demo cards).
const CATEGORY_PHOTO: Partial<Record<Category, string>> = {
  Agriculture: "/covers/solar-irrigation-futminna.jpg",
  AI: "/covers/yoruba-asr-unilag.jpg",
  Health: "/covers/malaria-rdt-abu.jpg",
  Education: "/covers/stem-kits-ui.jpg",
  Engineering: "/covers/biogas-hostel.jpg",
  Technology: "/covers/campus-ride-share.jpg",
  Creative: "/covers/adire-studio.jpg",
  Research: "/covers/water-quality-research.jpg",
};

/** Card-shaped view of a live devnet project. Money figures come from the chain. */
export function liveToCard({ chain, meta }: LiveProject): Project {
  const d = meta?.draft;
  const category: Category = d && (CATEGORIES as readonly string[]).includes(d.category) ? d.category : "Technology";
  const hue = parseInt(chain.address.slice(0, 6).replace(/[^0-9a-f]/gi, "a"), 36) % 360;
  return {
    id: chain.address,
    isDemo: false,
    title: d?.title ?? "On-chain project",
    summary: d?.summary ?? "Description not published on this site. Funding and milestones are live on Solana devnet.",
    problem: d?.problem ?? "",
    solution: d?.solution ?? "",
    category,
    creator: `${chain.creator.slice(0, 4)}…${chain.creator.slice(-4)}`,
    university: d?.university ?? "Solana devnet",
    campus: "",
    verified: false,
    goal: chain.goal,
    raised: chain.raised,
    released: chain.released,
    backers: chain.backerCount,
    deadline: new Date(chain.fundingDeadline * 1000).toISOString(),
    status: uiStatus(chain),
    team: d?.team ? d.team.split("\n").filter(Boolean) : [],
    hue,
    image: d ? CATEGORY_PHOTO[category] : undefined,
    milestones: Array.from({ length: chain.milestoneCount }, (_, i) => ({
      title: d?.milestones[i]?.title ?? `Milestone ${i + 1}`,
      deliverable: d?.milestones[i]?.deliverable ?? "",
      bps: chain.milestoneBps[i],
      status: (i < chain.releasedCount ? "Released" : "Pending") as MilestoneStatus,
    })),
  };
}

/**
 * Live projects as cards. By default only projects whose description was
 * published (and verified against the on-chain hash) are listed; pass
 * `all` to include bare on-chain projects, e.g. for platform totals.
 */
export async function liveCards({ all = false }: { all?: boolean } = {}): Promise<Project[]> {
  const live = await listLiveProjects();
  return (all ? live : live.filter((l) => l.meta)).map(liveToCard);
}
