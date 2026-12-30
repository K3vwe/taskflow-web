import { ChartNoAxesCombined } from "lucide-react";

export default function DashboardComingSoon() {
  return (
    <section className="m-auto flex flex-col items-center gap-3 px-6 py-10 text-center">
      <ChartNoAxesCombined size={36} className="text-(--secondary)" aria-hidden="true" />
      <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
      <p className="max-w-sm text-sm text-(--secondary)">
        Task summaries and progress charts are coming soon.
      </p>
    </section>
  );
}
