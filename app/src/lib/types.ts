export const CATEGORIES = [
  "Technology",
  "AI",
  "Agriculture",
  "Education",
  "Health",
  "Engineering",
  "Research",
  "Social Impact",
  "Business",
  "Creative",
] as const;
export type Category = (typeof CATEGORIES)[number];

// UI status badges from the spec (Section 3 "Design").
export const STATUSES = ["Funding", "Active", "Voting", "Completed", "Failed", "Refundable"] as const;
export type ProjectStatus = (typeof STATUSES)[number];

export type MilestoneStatus = "Pending" | "Voting" | "Passed" | "Rejected" | "Expired" | "Released";

export interface Milestone {
  title: string;
  deliverable: string;
  bps: number; // share of funds, basis points (sum 10_000)
  status: MilestoneStatus;
  approveWeight?: number;
  rejectWeight?: number;
  votingDeadline?: string;
  evidenceHash?: string;
}

export interface Project {
  id: string;
  isDemo: boolean;
  title: string;
  summary: string;
  problem: string;
  solution: string;
  category: Category;
  creator: string;
  university: string;
  campus: string;
  verified: boolean;
  goal: number; // Demo USD, whole units
  raised: number;
  released: number;
  backers: number;
  deadline: string; // ISO
  status: ProjectStatus;
  milestones: Milestone[];
  team: string[];
  hue: number; // cover gradient (used when there's no photo)
  image?: string; // cover photo under /public, e.g. /covers/<id>.jpg
}
