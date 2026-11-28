// Sign in with Solana: the exact message a wallet signs. Built identically on
// the server (to verify) and shown in the wallet (to sign). The server never
// trusts a client-supplied message; it rebuilds it from the signed nonce token.

export interface SiwsFields {
  domain: string;
  address: string;
  nonce: string;
  issuedAt: string; // ISO
  expiresAt: string; // ISO
}

export const SIWS_STATEMENT = "Sign in to CrowdCampus. This only proves you own this wallet; it costs nothing and moves no funds.";

export function siwsMessage(f: SiwsFields): string {
  return [
    `${f.domain} wants you to sign in with your Solana account:`,
    f.address,
    "",
    SIWS_STATEMENT,
    "",
    `URI: https://${f.domain}`,
    "Network: devnet",
    `Nonce: ${f.nonce}`,
    `Issued At: ${f.issuedAt}`,
    `Expiration Time: ${f.expiresAt}`,
  ].join("\n");
}

export function shortAddress(a: string): string {
  return `${a.slice(0, 4)}…${a.slice(-4)}`;
}
