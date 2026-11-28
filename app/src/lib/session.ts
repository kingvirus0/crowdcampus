// Server-only: HMAC-signed tokens for sign-in nonces and sessions.
import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "crypto";

export const SESSION_COOKIE = "cc_session";
export const SESSION_TTL_S = 7 * 24 * 60 * 60;
export const NONCE_TTL_MS = 5 * 60 * 1000;

const g = globalThis as unknown as { __ccSecret?: Buffer; __ccUsedNonces?: Map<string, number> };

function secret(): Buffer {
  const env = process.env.SESSION_SECRET;
  if (env && env.length >= 32) return Buffer.from(env);
  if (process.env.NODE_ENV === "production" && process.env.VERCEL) {
    throw new Error("SESSION_SECRET (32+ chars) must be set in production");
  }
  // Local/dev: a random per-process secret. Sessions reset when the server restarts.
  g.__ccSecret ??= randomBytes(32);
  return g.__ccSecret;
}

const b64 = (s: string) => Buffer.from(s).toString("base64url");
const unb64 = (s: string) => Buffer.from(s, "base64url").toString();
const mac = (data: string) => createHmac("sha256", secret()).update(data).digest("base64url");

/** `<base64url(json)>.<hmac>` */
export function sign(payload: object): string {
  const body = b64(JSON.stringify(payload));
  return `${body}.${mac(body)}`;
}

export function unsign<T>(token: string | undefined | null): T | null {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const want = Buffer.from(mac(body));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  try {
    return JSON.parse(unb64(body)) as T;
  } catch {
    return null;
  }
}

export function newNonce(): string {
  return randomBytes(16).toString("hex");
}

/** Single use: returns false if this nonce was already consumed. */
export function consumeNonce(nonce: string, expiresAtMs: number): boolean {
  const used = (g.__ccUsedNonces ??= new Map());
  const now = Date.now();
  for (const [n, exp] of used) if (exp < now) used.delete(n);
  if (used.has(nonce)) return false;
  used.set(nonce, expiresAtMs);
  return true;
}

export interface Session {
  address: string;
  exp: number; // unix ms
}

export function readSession(cookie: string | undefined): Session | null {
  const s = unsign<Session>(cookie);
  return s && s.exp > Date.now() ? s : null;
}
