// GET  -> live devnet projects (chain state + verified metadata)
// POST { address, draft } -> save metadata after checking it against the chain:
//      the Project must exist, and canonical SHA-256(draft) must equal its
//      on-chain metadata_hash. Goal and milestone shares must match too.
import { NextResponse } from "next/server";
import { canonicalMetadataHash } from "@/lib/canonical";
import { hashPayload, projectDraftSchema } from "@/lib/schema";
import { fetchChainProject, listLiveProjects, saveMeta } from "@/lib/chain/store";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(await listLiveProjects());
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { address?: string; draft?: unknown };
  const parsed = projectDraftSchema.safeParse(body.draft);
  if (!body.address || !parsed.success) {
    return NextResponse.json({ error: "Project details are incomplete." }, { status: 400 });
  }
  const chain = await fetchChainProject(body.address);
  if (!chain) return NextResponse.json({ error: "No such project on devnet (yet). Wait for confirmation and retry." }, { status: 404 });

  const draft = parsed.data;
  const hash = await canonicalMetadataHash(hashPayload(draft));
  if (hash !== chain.metadataHash) {
    return NextResponse.json({ error: "Details don't match the fingerprint stored on-chain." }, { status: 409 });
  }
  const bps = draft.milestones.map((m) => m.percent * 100);
  if (chain.goal !== draft.goal || bps.some((b, i) => chain.milestoneBps[i] !== b)) {
    return NextResponse.json({ error: "Goal or milestone shares differ from the on-chain project." }, { status: 409 });
  }
  await saveMeta(body.address, { draft, createdAt: new Date().toISOString() });
  return NextResponse.json({ ok: true, address: body.address });
}
