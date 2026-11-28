// Canonical JSON + SHA-256 (spec §14.4). Same input => same 32-byte hash,
// which is what gets stored on-chain as the project's metadata_hash.

type Json = null | boolean | number | string | Json[] | { [k: string]: Json | undefined };

export function canonicalSerialize(value: Json): string {
  return JSON.stringify(normalize(value));
}

function normalize(v: Json | undefined): Json | undefined {
  if (v === null || typeof v === "boolean") return v;
  if (typeof v === "string") return v.normalize("NFC").trim();
  if (typeof v === "number") {
    if (!Number.isSafeInteger(v)) throw new Error(`canonicalSerialize: non-integer number ${v}`);
    return v;
  }
  if (Array.isArray(v)) return v.map((x) => normalize(x) ?? null);
  if (v === undefined) return undefined;
  const out: { [k: string]: Json } = {};
  for (const k of Object.keys(v).sort()) {
    const n = normalize(v[k]);
    if (n !== undefined) out[k] = n;
  }
  return out;
}

export async function canonicalMetadataHash(value: Json): Promise<string> {
  const bytes = new TextEncoder().encode(canonicalSerialize(value));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
