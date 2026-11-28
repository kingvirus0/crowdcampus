// End-to-end check of Sign in with Solana against a running server.
// node scripts/test-siws.mjs [baseUrl]
import nacl from "tweetnacl";
import bs58 from "bs58";

const BASE = process.argv[2] || "http://localhost:3001";
const kp = nacl.sign.keyPair();
const address = bs58.encode(kp.publicKey);
const post = (p, body, headers = {}) =>
  fetch(BASE + p, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
let fails = 0;
const check = (name, ok) => { console.log(`${ok ? "PASS" : "FAIL"}  ${name}`); if (!ok) fails++; };

check("rejects a bad address", (await post("/api/auth/nonce", { address: "nope" })).status === 400);

const n = await (await post("/api/auth/nonce", { address })).json();
check("issues a message naming the wallet", n.message?.includes(address) && n.message.includes("Nonce:"));

const wrong = bs58.encode(nacl.sign.detached(new TextEncoder().encode(n.message + "x"), kp.secretKey));
check("rejects a signature over a different message", (await post("/api/auth/verify", { token: n.token, signature: wrong })).status === 401);

const sig = bs58.encode(nacl.sign.detached(new TextEncoder().encode(n.message), kp.secretKey));
const v = await post("/api/auth/verify", { token: n.token, signature: sig });
const cookie = v.headers.get("set-cookie")?.split(";")[0];
check("accepts the correct signature and sets a session", v.status === 200 && cookie?.startsWith("cc_session="));

check("refuses to reuse the same sign-in request", (await post("/api/auth/verify", { token: n.token, signature: sig })).status === 400);

const tampered = n.token.slice(0, -2) + (n.token.endsWith("A") ? "BB" : "AA");
check("rejects a tampered token", (await post("/api/auth/verify", { token: tampered, signature: sig })).status === 400);

const me = await (await fetch(BASE + "/api/auth/me", { headers: { cookie } })).json();
check("session identifies the wallet", me.address === address);
const anon = await (await fetch(BASE + "/api/auth/me")).json();
check("no cookie means signed out", anon.address === null);

console.log(fails ? `\n${fails} FAILED` : "\nALL PASS");
process.exit(fails ? 1 : 0);
