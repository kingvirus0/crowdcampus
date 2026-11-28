import { DEMO_PROJECTS } from "@/lib/demo-data";
import { ExploreBoard } from "./ExploreBoard";

export const metadata = { title: "Explore projects · CrowdCampus" };

export default function ExplorePage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <h1 data-build="type" className="font-display text-4xl font-bold">Explore projects</h1>
      <p data-build="frame" className="mt-2 text-ink-soft">Student projects funded through milestone escrow.</p>
      <ExploreBoard projects={DEMO_PROJECTS} />
    </div>
  );
}
