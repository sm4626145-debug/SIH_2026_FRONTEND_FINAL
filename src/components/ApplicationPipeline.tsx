import { useCallback, useEffect, useMemo, useState } from "react";
import { apiRequest } from "../api";

type ApplicationStatus =
  | "SUBMITTED"
  | "UNDER_REVIEW"
  | "SHORTLISTED"
  | "REJECTED"
  | "ACCEPTED"
  | "WITHDRAWN";

type CandidateApplication = {
  id: string;
  status: ApplicationStatus;
  createdAt: string;
  opportunity: { id: string; title: string; company: string };
};

type EmployerApplication = {
  id: string;
  status: ApplicationStatus;
  coverLetter: string | null;
  createdAt: string;
  opportunity: { id: string; title: string };
  candidate: {
    id: string;
    name: string;
    email: string;
    candidateProfile: {
      university: string;
      course: string | null;
      studyYear: string | null;
    } | null;
  };
};

const statusLabels: Record<ApplicationStatus, string> = {
  SUBMITTED: "Submitted",
  UNDER_REVIEW: "Under review",
  SHORTLISTED: "Shortlisted",
  REJECTED: "Not selected",
  ACCEPTED: "Accepted",
  WITHDRAWN: "Withdrawn",
};

const statusStyles: Record<ApplicationStatus, string> = {
  SUBMITTED: "bg-sky-400/10 text-sky-200",
  UNDER_REVIEW: "bg-amber-400/10 text-amber-200",
  SHORTLISTED: "bg-violet-400/10 text-violet-200",
  REJECTED: "bg-rose-400/10 text-rose-200",
  ACCEPTED: "bg-emerald-400/10 text-emerald-200",
  WITHDRAWN: "bg-gray-400/10 text-gray-300",
};

function isApplicationStatus(value: string): value is ApplicationStatus {
  return Object.prototype.hasOwnProperty.call(statusLabels, value);
}

const employerActions = [
  { status: "UNDER_REVIEW", label: "Review" },
  { status: "SHORTLISTED", label: "Shortlist" },
  { status: "REJECTED", label: "Not selected" },
  { status: "ACCEPTED", label: "Accept" },
] as const;

function formatDate(value: string): string {
  return new Date(value).toLocaleString();
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export function CandidateApplicationTracker() {
  const [applications, setApplications] = useState<CandidateApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest<{ applications: CandidateApplication[] }>("/applications/mine")
      .then(({ applications: result }) => {
        if (active) setApplications(result);
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(errorMessage(requestError, "Could not load your applications."));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return <p className="text-sm text-gray-400">Loading application outcomes...</p>;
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

  const activeCount = applications.filter((application) =>
    ["SUBMITTED", "UNDER_REVIEW", "SHORTLISTED"].includes(application.status),
  ).length;
  const acceptedCount = applications.filter(
    (application) => application.status === "ACCEPTED",
  ).length;
  const notSelectedCount = applications.filter(
    (application) => application.status === "REJECTED",
  ).length;

  return (
    <div className="space-y-6">
      <header>
        <h2 className="text-2xl font-bold text-teal-300">Application progress</h2>
        <p className="mt-1 text-sm text-gray-500">
          Statuses reflect updates recorded by the employer for your applications.
        </p>
      </header>

      <p className="rounded-xl border border-amber-400/15 bg-amber-400/[0.04] px-4 py-3 text-xs leading-relaxed text-amber-100/70">
        “Accepted” means the employer accepted your application. It does not
        confirm that you joined or started the role.
      </p>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Applications", value: applications.length, tone: "text-cyan-200" },
          { label: "In progress", value: activeCount, tone: "text-amber-200" },
          { label: "Accepted", value: acceptedCount, tone: "text-emerald-200" },
          { label: "Not selected", value: notSelectedCount, tone: "text-rose-200" },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl border border-white/[0.06] bg-[#161B27] p-4"
          >
            <p className="text-xs text-gray-500">{stat.label}</p>
            <p className={`mt-2 text-2xl font-bold ${stat.tone}`}>{stat.value}</p>
          </div>
        ))}
      </section>

      {applications.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-white/10 bg-[#161B27] p-6 text-sm text-gray-400">
          No applications yet. Apply to a live opportunity to start tracking its
          status here.
        </p>
      ) : (
        <section className="space-y-3">
          <h3 className="font-semibold text-white">Your applications</h3>
          {applications.map((application) => (
            <article
              key={application.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/[0.06] bg-[#161B27] p-5"
            >
              <div>
                <h4 className="font-semibold text-white">
                  {application.opportunity.title}
                </h4>
                <p className="mt-1 text-sm text-gray-400">
                  {application.opportunity.company}
                </p>
                <p className="mt-2 text-xs text-gray-600">
                  Applied {formatDate(application.createdAt)}
                </p>
              </div>
              <span
                className={`rounded-full px-3 py-1.5 text-xs font-semibold ${statusStyles[application.status]}`}
              >
                {statusLabels[application.status]}
              </span>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}

export default function EmployerHiringPipeline() {
  const [applications, setApplications] = useState<EmployerApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | "ALL">(
    "ALL",
  );

  const loadApplications = useCallback(async () => {
    setError("");
    try {
      const { applications: result } = await apiRequest<{
        applications: EmployerApplication[];
      }>("/applications/mine");
      setApplications(result);
    } catch (requestError) {
      setError(
        errorMessage(requestError, "Could not load your company applications."),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadApplications();
  }, [loadApplications]);

  async function updateStatus(application: EmployerApplication, status: ApplicationStatus) {
    setSavingId(application.id);
    setError("");
    setNotice("");
    try {
      await apiRequest(
        `/applications/${encodeURIComponent(application.id)}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({ status }),
        },
      );
      setNotice(
        `Application status updated to ${statusLabels[status].toLowerCase()}.`,
      );
      await loadApplications();
    } catch (requestError) {
      setError(errorMessage(requestError, "Could not update this application."));
    } finally {
      setSavingId(null);
    }
  }

  const counts = useMemo(() => {
    const result: Record<ApplicationStatus, number> = {
      SUBMITTED: 0,
      UNDER_REVIEW: 0,
      SHORTLISTED: 0,
      REJECTED: 0,
      ACCEPTED: 0,
      WITHDRAWN: 0,
    };
    for (const application of applications) result[application.status] += 1;
    return result;
  }, [applications]);

  const filteredApplications = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    return applications.filter((application) => {
      if (statusFilter !== "ALL" && application.status !== statusFilter) {
        return false;
      }
      if (!normalizedSearch) return true;
      return [
        application.candidate.name,
        application.candidate.email,
        application.candidate.candidateProfile?.university ?? "",
        application.candidate.candidateProfile?.course ?? "",
        application.opportunity.title,
      ].some((value) => value.toLowerCase().includes(normalizedSearch));
    });
  }, [applications, search, statusFilter]);

  if (loading) {
    return <p className="text-sm text-gray-400">Loading your hiring pipeline...</p>;
  }

  return (
    <div className="space-y-6">
      <header>
        <h2 className="text-2xl font-bold text-teal-300">Hiring pipeline</h2>
        <p className="mt-1 text-sm text-gray-500">
          Review applications for your company’s opportunities and update their
          current status.
        </p>
      </header>

      <p className="rounded-xl border border-amber-400/15 bg-amber-400/[0.04] px-4 py-3 text-xs leading-relaxed text-amber-100/70">
        The pipeline tracks application decisions only. Accepting an application
        does not confirm that a candidate has joined or been placed.
      </p>

      {(error || notice) && (
        <p
          role={error ? "alert" : "status"}
          className={`rounded-xl border px-4 py-3 text-sm ${
            error
              ? "border-red-500/30 bg-red-500/10 text-red-300"
              : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
          }`}
        >
          {error || notice}
        </p>
      )}

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Applications received", value: applications.length, tone: "text-cyan-200" },
          { label: "Needs review", value: counts.SUBMITTED, tone: "text-sky-200" },
          { label: "Shortlisted", value: counts.SHORTLISTED, tone: "text-violet-200" },
          { label: "Accepted", value: counts.ACCEPTED, tone: "text-emerald-200" },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl border border-white/[0.06] bg-[#161B27] p-4"
          >
            <p className="text-xs text-gray-500">{stat.label}</p>
            <p className={`mt-2 text-2xl font-bold ${stat.tone}`}>{stat.value}</p>
          </div>
        ))}
      </section>

      <section className="space-y-3 rounded-2xl border border-white/[0.06] bg-[#161B27] p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
          <label className="block text-xs text-gray-400">
            Search candidates or roles
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Name, email, university, or opportunity"
              className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
            />
          </label>
          <label className="block text-xs text-gray-400">
            Application stage
            <select
              value={statusFilter}
              onChange={(event) => {
                const value = event.currentTarget.value;
                setStatusFilter(
                  value === "ALL" || isApplicationStatus(value) ? value : "ALL",
                );
              }}
              className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-[#111620] px-3 py-2.5 text-sm text-white"
            >
              <option value="ALL">All stages</option>
              {(Object.keys(statusLabels) as ApplicationStatus[]).map((status) => (
                <option key={status} value={status}>
                  {statusLabels[status]}
                </option>
              ))}
            </select>
          </label>
        </div>

        {applications.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/10 p-5 text-sm text-gray-400">
            No applications have been submitted to your company’s opportunities
            yet.
          </p>
        ) : filteredApplications.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/10 p-5 text-sm text-gray-400">
            No applications match these filters.
          </p>
        ) : (
          <div className="space-y-3">
            {filteredApplications.map((application) => (
              <article
                key={application.id}
                className="space-y-4 rounded-xl border border-white/[0.06] bg-white/[0.02] p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-white">
                      {application.candidate.name}
                    </h3>
                    <a
                      href={`mailto:${application.candidate.email}`}
                      className="mt-1 block text-sm text-cyan-200 hover:text-cyan-100"
                    >
                      {application.candidate.email}
                    </a>
                    <p className="mt-1 text-xs text-gray-500">
                      {application.candidate.candidateProfile?.university ??
                        "Education not provided"}
                      {application.candidate.candidateProfile?.course
                        ? ` · ${application.candidate.candidateProfile.course}`
                        : ""}
                      {application.candidate.candidateProfile?.studyYear
                        ? ` · Year ${application.candidate.candidateProfile.studyYear}`
                        : ""}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold ${statusStyles[application.status]}`}
                  >
                    {statusLabels[application.status]}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.05] pt-3">
                  <div>
                    <p className="text-sm text-gray-300">
                      Applied for{" "}
                      <span className="font-semibold text-white">
                        {application.opportunity.title}
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-gray-600">
                      Applied {formatDate(application.createdAt)}
                    </p>
                  </div>
                  <span className="text-xs text-gray-600">
                    Current stage: {statusLabels[application.status]}
                  </span>
                </div>

                {application.coverLetter && (
                  <p className="whitespace-pre-wrap rounded-lg bg-white/[0.03] p-3 text-sm leading-relaxed text-gray-400">
                    {application.coverLetter}
                  </p>
                )}

                <div className="flex flex-wrap gap-2">
                  {employerActions.map((action) => (
                    <button
                      key={action.status}
                      type="button"
                      disabled={
                        savingId === application.id ||
                        application.status === action.status
                      }
                      onClick={() =>
                        void updateStatus(application, action.status)
                      }
                      className="rounded-lg border border-white/[0.08] px-3 py-1.5 text-xs font-medium text-gray-300 hover:bg-white/[0.06] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {savingId === application.id
                        ? "Saving..."
                        : action.label}
                    </button>
                  ))}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
