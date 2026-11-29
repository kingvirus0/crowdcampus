import type { Metadata } from "next";
import "./globals.css";
import "./appearance.css";
import { Footer, Header } from "@/components/SiteChrome";
import { SwarmBuild } from "@/swarm/SwarmBuild";
import { SWARM_BOOT_SCRIPT, THEME_BOOT_SCRIPT } from "@/lib/boot";
import { WalletProviders } from "@/components/wallet/WalletProviders";
import { AppearancePanel } from "@/components/AppearancePanel";

export const metadata: Metadata = {
  title: "CrowdCampus — Turning Campus Ideas Into Reality",
  description:
    "Student crowdfunding on Solana. Funds sit in milestone escrow and are released only when backers approve the work.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT + SWARM_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-screen">
        <WalletProviders>
          <Header />
          <main>{children}</main>
          <Footer />
          <SwarmBuild />
          <AppearancePanel />
        </WalletProviders>
      </body>
    </html>
  );
}
