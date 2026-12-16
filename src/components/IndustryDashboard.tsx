import { useEffect, useState } from "react";
import { apiRequest } from "../api";

type ApplicationStatus =
  | "SUBMITTED"
  | "UNDER_REVIEW"
  | "SHORTLISTED"
  | "ACCEPTED"
  | "REJECTED"
  | "WITHDRAWN";

type IndustryDashboardData = {
  metrics: {
    activeOpportunities: number;
    totalApplications: number;
    awaitingReview: number;
    shortlisted: number;
  };
  applicationsByStatus: {
    status: ApplicationStatus;
    label: string;
    count: number;
  }[];
  recentApplications: {
    id: string;
    candidateName: string;
    opportunityTitle: string;
    status: ApplicationStatus;
    createdAt: string;
  }[];
};

const statusColors: Record<ApplicationStatus, string> = {
  SUBMITTED: "#38BDF8",
  UNDER_REVIEW: "#FBBF24",
  SHORTLISTED: "#A78BFA",
  ACCEPTED: "#4ADE80",
  REJECTED: "#FB7185",
  WITHDRAWN: "#9CA3AF",
};

const metricCards = [
  {
    key: "activeOpportunities",
    label: "Active opportunities",
    color: "#4ADE80",
  },
  { key: "totalApplications", label: "Total applications", color: "#38BDF8" },
  { key: "awaitingReview", label: "Awaiting review", color: "#FBBF24" },
  { key: "shortlisted", label: "Shortlisted", color: "#A78BFA" },
] as const;

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString();
}

export default function IndustryDashboard({
  userName,
}: {
  userName: string;
}) {
  const [data, setData] = useState<IndustryDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest<IndustryDashboardData>("/industry/dashboard")
      .then((result) => {
        if (active) setData(result);
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Could not load the company dashboard.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const firstName = userName.trim().split(/\s+/)[0] || "there";

  if (loading) {
    return <p className="text-sm text-gray-400">Loading company dashboard...</p>;
  }
  if (error) {
    return (
      <p
        role="alert"
        className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300"
      >
        {error}
      </p>
    );
  }
  if (!data) {
    return (
      <p role="alert" className="text-sm text-red-300">
        Company dashboard data was not returned.
      </p>
    );
  }

  const largestStatusCount = Math.max(
    1,
    ...data.applicationsByStatus.map((item) => item.count),
  );
  const greetingHour = new Date().getHours();
  const greeting =
    greetingHour < 12
      ? "Good morning"
      : greetingHour < 17
        ? "Good afternoon"
        : "Good evening";

  return (
    <div className="space-y-6">
      <header>
        <h2 className="text-2xl font-bold text-orange-300">
          {greeting}, {firstName}
        </h2>
        <p className="mt-1 text-sm text-gray-500">
          A live overview of your company’s opportunities and applicants.
        </p>
      </header>

      <section
        aria-label="Company metrics"
        className="grid grid-cols-2 gap-4 lg:grid-cols-4"
      >
        {metricCards.map((card) => (
          <article
            key={card.key}
            className="rounded-2xl border border-white/[0.06] bg-[#161B27] p-4"
          >
            <p className="text-xs text-gray-500">{card.label}</p>
            <p
              className="mt-2 text-2xl font-bold"
              style={{ color: card.color }}
            >
              {data.metrics[card.key]}
            </p>
          </article>
        ))}
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <article className="rounded-2xl border border-white/[0.06] bg-[#161B27] p-5">
          <h3 className="font-semibold text-white">Applications by status</h3>
          <p className="mt-1 text-xs text-gray-500">
            Counts reflect applications to your company’s opportunities.
          </p>
          {data.metrics.totalApplications === 0 ? (
            <p className="mt-5 text-sm text-gray-400">
              Application status data will appear here when candidates apply.
            </p>
          ) : (
            <div className="mt-5 space-y-4">
              {data.applicationsByStatus.map((item) => (
                <div key={item.status}>
                  <div className="mb-1.5 flex justify-between text-xs">
                    <span className="text-gray-400">{item.label}</span>
                    <span className="font-semibold text-white">{item.count}</span>
                  </div>
                  <div
                    className="h-2 overflow-hidden rounded-full bg-white/[0.06]"
                    role="img"
                    aria-label={`${item.label}: ${item.count}`}
                  >
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${(item.count / largestStatusCount) * 100}%`,
                        backgroundColor: statusColors[item.status],
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>

        <article className="rounded-2xl border border-white/[0.06] bg-[#161B27] p-5">
          <h3 className="font-semibold text-white">Latest applications</h3>
          <p className="mt-1 text-xs text-gray-500">
            The five most recently submitted applications.
          </p>
          {data.recentApplications.length === 0 ? (
            <p className="mt-5 text-sm text-gray-400">
              No applications yet. New applicants will appear here.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-white/[0.05]">
              {data.recentApplications.map((application) => (
                <li
                  key={application.id}
                  className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-white">
                      {application.candidateName}
                    </p>
                    <p className="mt-1 truncate text-xs text-gray-400">
                      {application.opportunityTitle}
                    </p>
                    <p className="mt-1 text-xs text-gray-600">
                      {formatDate(application.createdAt)}
                    </p>
                  </div>
                  <span
                    className="shrink-0 rounded-full px-2.5 py-1 text-xs font-medium"
                    style={{
                      color: statusColors[application.status],
                      backgroundColor: `${statusColors[application.status]}18`,
                    }}
                  >
                    {data.applicationsByStatus.find(
                      (item) => item.status === application.status,
                    )?.label ?? application.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </article>
      </section>
    </div>
  );
}
