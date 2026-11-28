// One-time devnet setup: create the Demo USD mint (6 decimals, no freeze
// authority) and initialize the program Config with short demo timings.
// Idempotent: reuses the mint/config if they already exist.
//   npx tsx scripts/devnet/setup.mts
import * as anchor from "@coral-xyz/anchor";
import { PublicKey } from "@solana/web3.js";
import { createMint } from "@solana/spl-token";
import { DECIMALS, PROGRAM_ID, UNIT, configPda, connection, deployer, explorerAddr, explorerTx, program, readDevnet, writeDevnet } from "./common.mts";

// Spec §9 demo timings. Short on purpose: a whole lifecycle fits in a few minutes.
export const DEMO_CONFIG = {
  minFundingSecs: new anchor.BN(30),
  maxFundingSecs: new anchor.BN(60 * 24 * 60 * 60),
  milestoneSubmissionSecs: new anchor.BN(300),
  votingSecs: new anchor.BN(60),
  quorumBps: 2000,
  maxResubmissions: 1,
  minContribution: new anchor.BN(1 * UNIT),
};

const info = readDevnet();
console.log(`Program  ${PROGRAM_ID.toBase58()}\nDeployer ${deployer.publicKey.toBase58()}`);
if (!(await connection.getAccountInfo(PROGRAM_ID))) throw new Error("Program is not deployed on devnet yet.");

let mint: PublicKey;
if (info?.mint && (await connection.getAccountInfo(new PublicKey(info.mint)))) {
  mint = new PublicKey(info.mint);
  console.log(`Demo USD mint (existing) ${mint.toBase58()}`);
} else {
  mint = await createMint(connection, deployer, deployer.publicKey, null, DECIMALS);
  console.log(`Demo USD mint (created)  ${mint.toBase58()}  freeze authority: none`);
}

const config = configPda();
if (await connection.getAccountInfo(config)) {
  console.log(`Config (existing) ${config.toBase58()}`);
} else {
  const sig = await program.methods
    .initializeConfig(DEMO_CONFIG)
    .accountsPartial({ admin: deployer.publicKey, config, acceptedMint: mint })
    .rpc();
  console.log(`Config initialized ${config.toBase58()}\n  ${explorerTx(sig)}`);
}

writeDevnet({ programId: PROGRAM_ID.toBase58(), mint: mint.toBase58(), config: config.toBase58(), decimals: DECIMALS, mintLabel: "Demo USD" });
console.log(`\nSaved src/lib/chain/devnet.json\nProgram on Explorer: ${explorerAddr(PROGRAM_ID)}`);
