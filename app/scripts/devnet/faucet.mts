// Send test SOL and Demo USD to any wallet (e.g. your Phantom on devnet).
//   npx tsx scripts/devnet/faucet.mts <walletAddress> [demoUsd=500] [sol=0.2]
import { PublicKey } from "@solana/web3.js";
import { getOrCreateAssociatedTokenAccount, mintTo } from "@solana/spl-token";
import { UNIT, connection, deployer, explorerTx, fundSol, readDevnet } from "./common.mts";

const [addr, usd = "500", sol = "0.2"] = process.argv.slice(2);
if (!addr) throw new Error("usage: npx tsx scripts/devnet/faucet.mts <walletAddress> [demoUsd] [sol]");
const to = new PublicKey(addr);
const info = readDevnet();
if (!info) throw new Error("Run setup.mts first.");

if (Number(sol) > 0) console.log(`SOL      ${explorerTx(await fundSol(to, Number(sol)))}`);
const ata = await getOrCreateAssociatedTokenAccount(connection, deployer, new PublicKey(info.mint), to);
const sig = await mintTo(connection, deployer, new PublicKey(info.mint), ata.address, deployer, BigInt(Math.round(Number(usd) * UNIT)));
console.log(`Demo USD ${explorerTx(sig)}\nSent ${usd} Demo USD and ${sol} SOL to ${to.toBase58()}`);
