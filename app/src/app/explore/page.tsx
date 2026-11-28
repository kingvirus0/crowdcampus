import { DEMO_PROJECTS } from "@/lib/demo-data";
import { ExploreBoard } from "./ExploreBoard";
import { liveCards } from "@/lib/chain/cards";

// Live projects are read from devnet; refresh the list every 15 seconds.
export const revalidate = 15;

export const metadata = { title: "Explore projects · CrowdCampus" };

export default async function ExplorePage() {
  const live = await liveCards();
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <h1 data-build="type" className="font-display text-4xl font-bold">Explore projects</h1>
      <p data-build="frame" className="mt-2 text-ink-soft">Student projects funded through milestone escrow.</p>
      <ExploreBoard projects={[...live, ...DEMO_PROJECTS]} />
    </div>
  );
}
