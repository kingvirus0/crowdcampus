// POST { address } -> mint test Demo USD (and a little SOL for fees if the
// wallet is empty). Devnet only. Uses the local deployer key as mint
// authority: FAUCET_KEYPAIR env (JSON array) or ../.keys/deployer.json.
import { NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { Connection, Keypair, LAMPORTS_PER_SOL, PublicKey, SystemProgram, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";
import { getOrCreateAssociatedTokenAccount, mintTo } from "@solana/spl-token";
import { MINT, RPC_URL, UNIT } from "@/lib/chain/program";

const DEMO_USD = 500;
const g = globalThis as unknown as { __ccFaucet?: Map<string, number> };

function authority(): Keypair | null {
  try {
    const raw = process.env.FAUCET_KEYPAIR ?? fs.readFileSync(path.join(process.cwd(), "..", ".keys", "deployer.json"), "utf8");
    return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(raw)));
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  const { address } = (await req.json().catch(() => ({}))) as { address?: string };
  let to: PublicKey;
  try {
    to = new PublicKey(address ?? "");
  } catch {
    return NextResponse.json({ error: "Not a valid wallet address." }, { status: 400 });
  }
  const auth = authority();
  if (!MINT || !auth) return NextResponse.json({ error: "Test faucet isn't configured on this server." }, { status: 503 });

  const last = (g.__ccFaucet ??= new Map()).get(to.toBase58()) ?? 0;
  if (Date.now() - last < 60_000) return NextResponse.json({ error: "One faucet request per minute." }, { status: 429 });
  g.__ccFaucet.set(to.toBase58(), Date.now());

  try {
    const conn = new Connection(RPC_URL, "confirmed");
    let solSig: string | null = null;
    if ((await conn.getBalance(to)) < 0.01 * LAMPORTS_PER_SOL) {
      solSig = await sendAndConfirmTransaction(
        conn,
        new Transaction().add(SystemProgram.transfer({ fromPubkey: auth.publicKey, toPubkey: to, lamports: 0.05 * LAMPORTS_PER_SOL })),
        [auth]
      );
    }
    const ata = await getOrCreateAssociatedTokenAccount(conn, auth, MINT, to);
    const sig = await mintTo(conn, auth, MINT, ata.address, auth, BigInt(DEMO_USD * UNIT));
    return NextResponse.json({ ok: true, amount: DEMO_USD, signature: sig, solSignature: solSig });
  } catch (e) {
    g.__ccFaucet.delete(to.toBase58());
    return NextResponse.json({ error: `Faucet failed: ${e instanceof Error ? e.message : e}` }, { status: 500 });
  }
}
