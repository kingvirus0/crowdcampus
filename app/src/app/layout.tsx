import type { Metadata } from "next";
import "./globals.css";
import { Footer, Header } from "@/components/SiteChrome";
import { SWARM_BOOT_SCRIPT, SwarmBuild } from "@/swarm/SwarmBuild";
import { THEME_BOOT_SCRIPT } from "@/components/ThemeSwitcher";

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
        <Header />
        <main>{children}</main>
        <Footer />
        <SwarmBuild />
      </body>
    </html>
  );
}
