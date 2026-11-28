// POST { address } -> { message, token }: the message to sign plus a signed,
// short-lived token that lets /verify rebuild it exactly.
import { NextResponse } from "next/server";
import { PublicKey } from "@solana/web3.js";
import { NONCE_TTL_MS, newNonce, sign } from "@/lib/session";
import { siwsMessage, type SiwsFields } from "@/lib/siws";

export async function POST(req: Request) {
  const { address } = (await req.json().catch(() => ({}))) as { address?: string };
  try {
    if (!address || !PublicKey.isOnCurve(new PublicKey(address).toBytes())) throw new Error();
  } catch {
    return NextResponse.json({ error: "Not a valid Solana wallet address" }, { status: 400 });
  }
  const now = Date.now();
  const fields: SiwsFields = {
    domain: req.headers.get("host") ?? "localhost",
    address,
    nonce: newNonce(),
    issuedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + NONCE_TTL_MS).toISOString(),
  };
  return NextResponse.json({ message: siwsMessage(fields), token: sign(fields) });
}
