import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../api";

type OpportunityKind =
  | "INTERNSHIP"
  | "FULL_TIME"
  | "APPRENTICESHIP"
  | "PROJECT"
  | "FDP"
  | "FACULTY_INTERNSHIP"
  | "CONSULTANCY"
  | "RESEARCH";

type Opportunity = {
  id: string;
  title: string;
  kind: OpportunityKind;
  description: string;
  duration: string | null;
  stipend: string | null;
  location: string | null;
  skills: string[];
  company: { name: string; sector: string | null };
  createdAt: string;
};

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export default function AcademicInternships() {
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadInternships = useCallback(async () => {
    setError("");
    try {
      const result = await apiRequest<{ opportunities: Opportunity[] }>(
        "/opportunities",
      );
      setOpportunities(
        result.opportunities.filter(
          (opportunity) => opportunity.kind === "INTERNSHIP",
        ),
      );
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Could not load open internships."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInternships();
  }, [loadInternships]);

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-bold text-white">Open Industry Internships</h3>
        <p className="mt-1 text-xs text-gray-500">
          Browse internship opportunities currently published by Industry accounts.
          Academician accounts can view these listings but cannot apply.
        </p>
      </div>

      {error && (
        <div role="alert" className="flex flex-col gap-3 rounded-xl border border-red-400/20 bg-red-400/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-red-200">{error}</p>
          <button
            type="button"
            onClick={() => void loadInternships()}
            className="self-start text-xs font-semibold text-red-100 underline sm:self-auto"
          >
            Try again
          </button>
        </div>
      )}

      {loading ? (
        <p className="py-8 text-center text-sm text-gray-500">Loading open internships...</p>
      ) : opportunities.length === 0 && !error ? (
        <div className="rounded-2xl border border-dashed border-white/[0.1] bg-[#161B27]/60 px-6 py-10 text-center">
          <p className="text-sm font-semibold text-gray-300">
            No open internships are available right now
          </p>
          <p className="mt-1 text-xs text-gray-500">
            Industry-posted internships will appear here when they are published.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {opportunities.map((opportunity) => (
            <article
              key={opportunity.id}
              className="flex flex-col gap-4 rounded-2xl border border-white/[0.06] bg-[#161B27] p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h4 className="text-sm font-semibold text-white">{opportunity.title}</h4>
                  <p className="mt-1 text-xs text-gray-400">
                    {opportunity.company.name}
                    {opportunity.company.sector ? ` · ${opportunity.company.sector}` : ""}
                  </p>
                </div>
                <span className="shrink-0 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2.5 py-1 text-xs font-medium text-emerald-300">
                  Open
                </span>
              </div>

              <p className="whitespace-pre-wrap text-sm leading-relaxed text-gray-400">
                {opportunity.description}
              </p>

              <div className="flex flex-wrap gap-2 text-xs">
                {opportunity.duration && (
                  <span className="rounded-lg border border-white/[0.06] bg-white/[0.03] px-2.5 py-1.5 text-gray-300">
                    Duration: {opportunity.duration}
                  </span>
                )}
                {opportunity.stipend && (
                  <span className="rounded-lg border border-white/[0.06] bg-white/[0.03] px-2.5 py-1.5 text-gray-300">
                    Stipend: {opportunity.stipend}
                  </span>
                )}
                {opportunity.location && (
                  <span className="rounded-lg border border-white/[0.06] bg-white/[0.03] px-2.5 py-1.5 text-gray-300">
                    Location: {opportunity.location}
                  </span>
                )}
              </div>

              {opportunity.skills.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {opportunity.skills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-full border border-[#FB923C]/15 bg-[#FB923C]/[0.08] px-2.5 py-1 text-xs text-orange-200"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              )}

              <p className="mt-auto border-t border-white/[0.06] pt-3 text-[11px] text-gray-600">
                Posted {new Date(opportunity.createdAt).toLocaleDateString()}
              </p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
