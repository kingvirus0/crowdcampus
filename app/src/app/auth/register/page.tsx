import { WalletSignIn } from "@/components/wallet/WalletSignIn";

export const metadata = { title: "Join CrowdCampus · CrowdCampus" };

export default function Page() {
  return (
    <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
      <WalletSignIn title="Join CrowdCampus" subtitle="Your Solana wallet is your account. Students launch projects; anyone can back them." />
      <p className="mt-4 text-center text-xs text-muted">Email sign-in for non-crypto backers is on the roadmap.</p>
    </div>
  );
}
