import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../api";

type AcademicOpportunityKind =
  | "FDP"
  | "FACULTY_INTERNSHIP"
  | "CONSULTANCY"
  | "RESEARCH";

type Opportunity = {
  id: string;
  title: string;
  kind: AcademicOpportunityKind | "INTERNSHIP";
  description: string;
  duration: string | null;
  stipend: string | null;
  location: string | null;
  deadline: string | null;
  seats: number | null;
  skills: string[];
  company: { name: string; sector: string | null };
  createdAt: string;
};

type FdpResearchOpportunity = Omit<Opportunity, "kind"> & {
  kind: AcademicOpportunityKind;
};

const kindLabels: Record<AcademicOpportunityKind, string> = {
  FDP: "Faculty Development Program",
  FACULTY_INTERNSHIP: "Faculty Internship",
  CONSULTANCY: "Consultancy",
  RESEARCH: "Research Opportunity",
};

const kindColors: Record<AcademicOpportunityKind, string> = {
  FDP: "#818CF8",
  FACULTY_INTERNSHIP: "#34D399",
  CONSULTANCY: "#F59E0B",
  RESEARCH: "#F472B6",
};

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function formatDate(value: string): string {
  return new Date(`${value}T00:00:00`).toLocaleDateString();
}

export default function AcademicFdpResearch() {
  const [opportunities, setOpportunities] = useState<FdpResearchOpportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadOpportunities = useCallback(async () => {
    setError("");
    try {
      const result = await apiRequest<{ opportunities: Opportunity[] }>(
        "/opportunities",
      );
      setOpportunities(
        result.opportunities.filter(
          (opportunity): opportunity is FdpResearchOpportunity =>
            opportunity.kind !== "INTERNSHIP",
        ),
      );
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Could not load FDP and research listings."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOpportunities();
  }, [loadOpportunities]);

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-bold text-white">FDPs & Research Opportunities</h3>
        <p className="mt-1 text-xs text-gray-500">
          Browse active Industry listings. Academician accounts can view these
          listings but cannot apply.
        </p>
      </div>

      <p className="text-xs text-gray-600">
        Listing details are publisher-provided. Available seats are informational and do not decrease from browsing.
      </p>

      {error && (
        <div role="alert" className="flex flex-col gap-3 rounded-xl border border-red-400/20 bg-red-400/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-red-200">{error}</p>
          <button
            type="button"
            onClick={() => void loadOpportunities()}
            className="self-start text-xs font-semibold text-red-100 underline sm:self-auto"
          >
            Try again
          </button>
        </div>
      )}

      {loading ? (
        <p className="py-8 text-center text-sm text-gray-500">
          Loading FDP and research opportunities...
        </p>
      ) : opportunities.length === 0 && !error ? (
        <div className="rounded-2xl border border-dashed border-white/[0.1] bg-[#161B27]/60 px-6 py-10 text-center">
          <p className="text-sm font-semibold text-gray-300">
            No open FDP or research listings are available right now
          </p>
          <p className="mt-1 text-xs text-gray-500">
            Active Industry accounts can publish listings through their Opportunities portal.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {opportunities.map((opportunity) => {
            const color = kindColors[opportunity.kind];
            return (
              <article
                key={opportunity.id}
                className="flex flex-col gap-4 rounded-2xl border border-white/[0.06] bg-[#161B27] p-5"
              >
                <div>
                  <span
                    className="inline-flex rounded-full border px-2.5 py-1 text-xs font-medium"
                    style={{
                      color,
                      borderColor: `${color}30`,
                      background: `${color}12`,
                    }}
                  >
                    {kindLabels[opportunity.kind]}
                  </span>
                  <h4 className="mt-2 text-sm font-semibold text-white">
                    {opportunity.title}
                  </h4>
                  <p className="mt-1 text-xs text-gray-400">
                    {opportunity.company.name}
                    {opportunity.company.sector ? ` · ${opportunity.company.sector}` : ""}
                  </p>
                </div>

                <p className="whitespace-pre-wrap text-sm leading-relaxed text-gray-400">
                  {opportunity.description}
                </p>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  {opportunity.duration && (
                    <div className="rounded-lg border border-white/[0.04] bg-white/[0.03] p-2">
                      <p className="text-gray-500">Duration</p>
                      <p className="mt-0.5 font-semibold text-white">{opportunity.duration}</p>
                    </div>
                  )}
                  {opportunity.stipend && (
                    <div className="rounded-lg border border-white/[0.04] bg-white/[0.03] p-2">
                      <p className="text-gray-500">Stipend / funding</p>
                      <p className="mt-0.5 font-semibold text-white">{opportunity.stipend}</p>
                    </div>
                  )}
                  {opportunity.seats !== null && (
                    <div className="rounded-lg border border-white/[0.04] bg-white/[0.03] p-2">
                      <p className="text-gray-500">Available seats (reported)</p>
                      <p className="mt-0.5 font-semibold text-white">{opportunity.seats}</p>
                    </div>
                  )}
                  {opportunity.deadline && (
                    <div className="rounded-lg border border-white/[0.04] bg-white/[0.03] p-2">
                      <p className="text-gray-500">Deadline</p>
                      <p className="mt-0.5 font-semibold text-white">
                        {formatDate(opportunity.deadline)}
                      </p>
                    </div>
                  )}
                  {opportunity.location && (
                    <div className="rounded-lg border border-white/[0.04] bg-white/[0.03] p-2">
                      <p className="text-gray-500">Location</p>
                      <p className="mt-0.5 font-semibold text-white">{opportunity.location}</p>
                    </div>
                  )}
                </div>

                {opportunity.skills.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {opportunity.skills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-full border border-white/[0.06] bg-white/[0.04] px-2.5 py-1 text-xs text-gray-300"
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
            );
          })}
        </div>
      )}
    </div>
  );
}
