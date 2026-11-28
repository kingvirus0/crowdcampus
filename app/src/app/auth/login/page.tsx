import { WalletSignIn } from "@/components/wallet/WalletSignIn";

export const metadata = { title: "Sign in · CrowdCampus" };

export default function Page() {
  return (
    <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
      <WalletSignIn title="Sign in" subtitle="Use your Solana wallet. No password, no email." />
      <p className="mt-4 text-center text-xs text-muted">Email sign-in for non-crypto backers is on the roadmap.</p>
    </div>
  );
}
