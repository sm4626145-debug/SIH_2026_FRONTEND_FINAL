import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../api";

type Opportunity = {
  id: string;
  title: string;
  kind: string;
  description: string;
  duration: string | null;
  stipend: string | null;
  location: string | null;
  deadline: string | null;
  seats: number | null;
  skills: string[];
  status: "OPEN" | "CLOSED";
  company: { name: string; sector: string | null };
  createdAt: string;
};

export default function InstitutionOpportunities() {
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadOpportunities = useCallback(async () => {
    setError("");
    try {
      const result = await apiRequest<{ opportunities: Opportunity[] }>(
        "/opportunities",
      );
      setOpportunities(result.opportunities.filter((item) => item.status === "OPEN"));
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not load opportunities.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOpportunities();
  }, [loadOpportunities]);

  return (
    <div className="space-y-5">
      <header>
        <h2 className="text-xl font-bold text-[#FB923C]">Industry Partnerships</h2>
        <p className="mt-1 text-sm text-gray-500">
          Browse open Industry opportunities. This is read-only for Institutions.
        </p>
      </header>

      {error && (
        <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-sm text-gray-400">Loading opportunities...</p>
      ) : opportunities.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-white/10 bg-[#161B27] p-6 text-sm text-gray-400">
          No open Industry opportunities are available right now.
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {opportunities.map((opportunity) => (
            <article key={opportunity.id} className="flex flex-col gap-4 rounded-2xl border border-white/[0.06] bg-[#161B27] p-5">
              <div>
                <span className="rounded-full border border-orange-400/20 bg-orange-400/10 px-2.5 py-1 text-xs text-orange-300">
                  {opportunity.kind.split("_").join(" ")}
                </span>
                <h3 className="mt-2 font-semibold text-white">{opportunity.title}</h3>
                <p className="mt-1 text-xs text-gray-500">
                  {opportunity.company.name}
                  {opportunity.company.sector ? ` · ${opportunity.company.sector}` : ""}
                </p>
              </div>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-gray-400">{opportunity.description}</p>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {opportunity.duration && <p className="rounded-lg border border-white/[0.04] bg-white/[0.03] p-2 text-gray-300"><span className="text-gray-500">Duration: </span>{opportunity.duration}</p>}
                {opportunity.stipend && <p className="rounded-lg border border-white/[0.04] bg-white/[0.03] p-2 text-gray-300"><span className="text-gray-500">Funding: </span>{opportunity.stipend}</p>}
                {opportunity.location && <p className="rounded-lg border border-white/[0.04] bg-white/[0.03] p-2 text-gray-300"><span className="text-gray-500">Location: </span>{opportunity.location}</p>}
                {opportunity.deadline && <p className="rounded-lg border border-white/[0.04] bg-white/[0.03] p-2 text-gray-300"><span className="text-gray-500">Deadline: </span>{new Date(`${opportunity.deadline}T00:00:00`).toLocaleDateString()}</p>}
                {opportunity.seats !== null && <p className="rounded-lg border border-white/[0.04] bg-white/[0.03] p-2 text-gray-300"><span className="text-gray-500">Reported seats: </span>{opportunity.seats}</p>}
              </div>
              {opportunity.skills.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {opportunity.skills.map((skill) => (
                    <span key={skill} className="rounded-full border border-white/[0.06] bg-white/[0.04] px-2.5 py-1 text-xs text-gray-300">{skill}</span>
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
