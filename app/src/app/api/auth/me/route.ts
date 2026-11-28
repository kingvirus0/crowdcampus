import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE, readSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const s = readSession((await cookies()).get(SESSION_COOKIE)?.value);
  return NextResponse.json({ address: s?.address ?? null });
}
