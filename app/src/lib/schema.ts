import { z } from "zod";
import { CATEGORIES } from "./types";

// One schema for client and server (spec Section 3, Create).
export const milestoneSchema = z.object({
  title: z.string().trim().min(3, "Give the milestone a title").max(80),
  description: z.string().trim().max(400),
  deliverable: z.string().trim().min(5, "Say what backers will see as proof").max(200),
  percent: z.number().int("Whole numbers only").min(5, "Each milestone needs at least 5%").max(100),
});

export const projectDraftSchema = z
  .object({
    title: z.string().trim().min(5, "At least 5 characters").max(90),
    summary: z.string().trim().min(20, "At least 20 characters").max(160),
    category: z.enum(CATEGORIES, { message: "Pick a category" }),
    university: z.string().trim().min(3, "Which university?").max(120),
    problem: z.string().trim().min(30, "Describe the problem in a few sentences").max(2000),
    solution: z.string().trim().min(30, "Describe your plan in a few sentences").max(2000),
    goal: z.number().int("Whole Demo USD only").min(50, "Minimum goal is 50").max(1_000_000),
    durationDays: z.number().int().min(7, "At least 7 days").max(60, "At most 60 days"),
    team: z.string().trim().max(400),
    links: z.string().trim().max(600),
    milestones: z.array(milestoneSchema).min(1, "Add at least one milestone").max(5, "At most 5 milestones"),
  })
  .refine((d) => d.milestones.reduce((s, m) => s + m.percent, 0) === 100, {
    path: ["milestones"],
    message: "Milestone shares must add up to exactly 100%",
  });

export type ProjectDraft = z.infer<typeof projectDraftSchema>;

/**
 * The exact object whose canonical SHA-256 becomes the on-chain metadata_hash.
 * Numbers are encoded as decimal strings (spec §14.4).
 */
export function hashPayload(d: ProjectDraft) {
  return {
    ...d,
    goal: String(d.goal),
    durationDays: String(d.durationDays),
    milestones: d.milestones.map((m) => ({ ...m, percent: String(m.percent) })),
  };
}
