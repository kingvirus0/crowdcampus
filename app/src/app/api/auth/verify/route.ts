// POST { token, signature } -> sets the session cookie if the wallet signed
// exactly the message we issued, before it expired, and only once.
import { NextResponse } from "next/server";
import bs58 from "bs58";
import nacl from "tweetnacl";
import { SESSION_COOKIE, SESSION_TTL_S, consumeNonce, sign, unsign } from "@/lib/session";
import { siwsMessage, type SiwsFields } from "@/lib/siws";

export async function POST(req: Request) {
  const { token, signature } = (await req.json().catch(() => ({}))) as { token?: string; signature?: string };
  const fields = unsign<SiwsFields>(token);
  if (!fields || !signature) {
    return NextResponse.json({ error: "Sign-in request is invalid. Try again." }, { status: 400 });
  }
  const expires = Date.parse(fields.expiresAt);
  if (!(expires > Date.now())) {
    return NextResponse.json({ error: "Sign-in request expired. Try again." }, { status: 400 });
  }
  if (fields.domain !== (req.headers.get("host") ?? "localhost")) {
    return NextResponse.json({ error: "Sign-in request was issued for another site." }, { status: 400 });
  }

  let ok = false;
  try {
    ok = nacl.sign.detached.verify(
      new TextEncoder().encode(siwsMessage(fields)),
      bs58.decode(signature),
      bs58.decode(fields.address)
    );
  } catch {
    ok = false;
  }
  if (!ok) return NextResponse.json({ error: "Signature does not match this wallet." }, { status: 401 });
  if (!consumeNonce(fields.nonce, expires)) {
    return NextResponse.json({ error: "This sign-in request was already used." }, { status: 400 });
  }

  const res = NextResponse.json({ address: fields.address });
  res.cookies.set(SESSION_COOKIE, sign({ address: fields.address, exp: Date.now() + SESSION_TTL_S * 1000 }), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && !(req.headers.get("host") ?? "").startsWith("localhost"),
    path: "/",
    maxAge: SESSION_TTL_S,
  });
  return res;
}
