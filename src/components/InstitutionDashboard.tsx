import { useEffect, useState } from "react";
import { apiRequest } from "../api";

type Summary = {
  latestReportingYear: number | null;
  cohortSize: number;
  placedCount: number;
  placementRate: number | null;
  reportCount: number;
  openOpportunities: number;
  upcomingEvents: number;
  mentorshipStatus: string;
};

export default function InstitutionDashboard({
  userName,
  userEmail,
  onOpenPlacements,
  onOpenOpportunities,
  onOpenEvents,
  onOpenMentorship,
  onOpenLabourIntel,
}: {
  userName: string;
  userEmail: string;
  onOpenPlacements: () => void;
  onOpenOpportunities: () => void;
  onOpenEvents: () => void;
  onOpenMentorship: () => void;
  onOpenLabourIntel: () => void;
}) {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest<{ summary: Summary }>("/institution-dashboard")
      .then(({ summary: result }) => {
        if (active) setSummary(result);
      })
      .catch((requestError) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Could not load institution dashboard.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const cards = [
    {
      label: "Placement Reports",
      value: summary ? String(summary.reportCount) : "…",
      sub: summary?.latestReportingYear
        ? `Latest year ${summary.latestReportingYear}`
        : "No reports yet",
      color: "#4ADE80",
    },
    {
      label: "Placement Rate",
      value: summary?.placementRate === null || summary?.placementRate === undefined
        ? "N/A"
        : `${summary.placementRate}%`,
      sub: `${summary?.placedCount ?? 0} placed of ${summary?.cohortSize ?? 0}`,
      color: "#2DD4BF",
    },
    {
      label: "Open Opportunities",
      value: summary ? String(summary.openOpportunities) : "…",
      sub: "Live Industry listings",
      color: "#FB923C",
    },
    {
      label: "Mentorship",
      value: summary?.mentorshipStatus ?? "…",
      sub: `${summary?.upcomingEvents ?? 0} upcoming collaboration events`,
      color: "#F472B6",
    },
  ];

  return (
    <div className="space-y-6">
      <header>
        <h2 className="text-2xl font-bold text-[#67E8F9]">
          Welcome, {userName || "Institution"}
        </h2>
        {userEmail && <p className="mt-1 text-xs text-gray-500">{userEmail}</p>}
        <p className="mt-1 text-sm text-gray-500">
          Institution overview from saved reports and live platform records.
        </p>
      </header>

      {error && (
        <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </p>
      )}

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="rounded-2xl border border-white/[0.06] bg-[#161B27] p-5">
            <p className="text-xs text-gray-500">{card.label}</p>
            <p className="mt-2 text-xl font-bold text-white" style={{ color: card.color }}>{card.value}</p>
            <p className="mt-1 text-xs text-gray-500">{card.sub}</p>
          </div>
        ))}
      </div>

      <section className="rounded-2xl border border-white/[0.06] bg-[#161B27] p-5">
        <h3 className="mb-3 text-sm font-bold text-white">Quick links</h3>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          <button type="button" onClick={onOpenPlacements} className="rounded-xl border border-white/10 px-3 py-2.5 text-left text-sm text-gray-300 hover:bg-white/[0.06]">Manage placement reports</button>
          <button type="button" onClick={onOpenOpportunities} className="rounded-xl border border-white/10 px-3 py-2.5 text-left text-sm text-gray-300 hover:bg-white/[0.06]">Browse Industry opportunities</button>
          <button type="button" onClick={onOpenEvents} className="rounded-xl border border-white/10 px-3 py-2.5 text-left text-sm text-gray-300 hover:bg-white/[0.06]">Manage collaboration events</button>
          <button type="button" onClick={onOpenMentorship} className="rounded-xl border border-white/10 px-3 py-2.5 text-left text-sm text-gray-300 hover:bg-white/[0.06]">Manage mentorship</button>
          <button type="button" onClick={onOpenLabourIntel} className="rounded-xl border border-white/10 px-3 py-2.5 text-left text-sm text-gray-300 hover:bg-white/[0.06]">Open Labour Intel</button>
        </div>
      </section>
    </div>
  );
}
