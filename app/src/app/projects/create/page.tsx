import { CreateWizard } from "./CreateWizard";

export const metadata = { title: "Launch a project · CrowdCampus" };

export default function CreatePage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 data-build="type" className="font-display text-4xl font-bold">Launch your project</h1>
      <p className="mt-2 text-ink-soft">
        Split your goal into milestones. Backers fund into escrow, and each milestone&apos;s share is released when they
        approve your evidence. Your draft saves automatically in this browser.
      </p>
      <CreateWizard />
    </div>
  );
}
