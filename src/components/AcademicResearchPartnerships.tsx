import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { apiRequest } from "../api";

type ResearchOpportunity = {
  id: string;
  title: string;
  kind: "RESEARCH";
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

type InterestStatus = "PENDING" | "ACCEPTED" | "DECLINED" | "WITHDRAWN";

type ResearchInterest = {
  id: string;
  message: string;
  status: InterestStatus;
  createdAt: string;
  updatedAt: string;
  opportunity: {
    id: string;
    title: string;
    status: "OPEN" | "CLOSED";
    company: { name: string };
  };
};

const statusLabels: Record<InterestStatus, string> = {
  PENDING: "Pending",
  ACCEPTED: "Accepted",
  DECLINED: "Declined",
  WITHDRAWN: "Withdrawn",
};

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export default function AcademicResearchPartnerships() {
  const [opportunities, setOpportunities] = useState<ResearchOpportunity[]>([]);
  const [interests, setInterests] = useState<ResearchInterest[]>([]);
  const [activeOpportunityId, setActiveOpportunityId] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadData = useCallback(async () => {
    setError("");
    try {
      const [opportunityResult, interestResult] = await Promise.all([
        apiRequest<{ opportunities: ResearchOpportunity[] }>("/opportunities"),
        apiRequest<{ interests: ResearchInterest[] }>("/research-interests/mine"),
      ]);
      setOpportunities(
        opportunityResult.opportunities.filter(
          (opportunity) => opportunity.kind === "RESEARCH",
        ),
      );
      setInterests(interestResult.interests);
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Could not load research partnerships."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function submitInterest(
    event: FormEvent<HTMLFormElement>,
    opportunityId: string,
  ) {
    event.preventDefault();
    setBusyId(opportunityId);
    setError("");
    setNotice("");
    try {
      await apiRequest(
        `/research-interests/opportunities/${encodeURIComponent(opportunityId)}`,
        {
          method: "POST",
          body: JSON.stringify({ message }),
        },
      );
      setActiveOpportunityId("");
      setMessage("");
      setNotice("Your interest request was sent to the Industry publisher.");
      await loadData();
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Could not send your interest request."));
    } finally {
      setBusyId("");
    }
  }

  async function withdrawInterest(interestId: string) {
    setBusyId(interestId);
    setError("");
    setNotice("");
    try {
      await apiRequest(`/research-interests/${encodeURIComponent(interestId)}`, {
        method: "DELETE",
      });
      setNotice("Your pending interest request was withdrawn.");
      await loadData();
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Could not withdraw your request."));
    } finally {
      setBusyId("");
    }
  }

  const interestByOpportunity = new Map(
    interests.map((interest) => [interest.opportunity.id, interest]),
  );

  return (
    <div className="space-y-5">
      <header>
        <h3 className="text-sm font-bold text-white">Research Partnerships</h3>
        <p className="mt-1 text-xs leading-relaxed text-gray-500">
          Browse active Industry research listings and send a short interest
          request. A request is not a contract or a seat reservation.
        </p>
      </header>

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

      {loading ? (
        <p className="py-8 text-center text-sm text-gray-500">
          Loading research listings...
        </p>
      ) : opportunities.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/[0.1] bg-[#161B27]/60 px-6 py-10 text-center">
          <p className="text-sm font-semibold text-gray-300">
            No open Industry research listings are available right now.
          </p>
          <p className="mt-1 text-xs text-gray-500">
            Your previously submitted requests remain listed below.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {opportunities.map((opportunity) => {
            const existingInterest = interestByOpportunity.get(opportunity.id);
            const busy = busyId === opportunity.id;
            return (
              <article
                key={opportunity.id}
                className="flex flex-col gap-4 rounded-2xl border border-white/[0.06] bg-[#161B27] p-5"
              >
                <div>
                  <span className="inline-flex rounded-full border border-pink-400/20 bg-pink-400/10 px-2.5 py-1 text-xs text-pink-300">
                    Research Opportunity
                  </span>
                  <h4 className="mt-2 text-sm font-semibold text-white">
                    {opportunity.title}
                  </h4>
                  <p className="mt-1 text-xs text-gray-400">
                    {opportunity.company.name}
                    {opportunity.company.sector
                      ? ` · ${opportunity.company.sector}`
                      : ""}
                  </p>
                </div>

                <p className="whitespace-pre-wrap text-sm leading-relaxed text-gray-400">
                  {opportunity.description}
                </p>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  {opportunity.duration && (
                    <p className="rounded-lg border border-white/[0.04] bg-white/[0.03] p-2 text-gray-300">
                      <span className="text-gray-500">Duration: </span>
                      {opportunity.duration}
                    </p>
                  )}
                  {opportunity.stipend && (
                    <p className="rounded-lg border border-white/[0.04] bg-white/[0.03] p-2 text-gray-300">
                      <span className="text-gray-500">Funding / stipend: </span>
                      {opportunity.stipend}
                    </p>
                  )}
                  {opportunity.seats !== null && (
                    <p className="rounded-lg border border-white/[0.04] bg-white/[0.03] p-2 text-gray-300">
                      <span className="text-gray-500">Reported slots: </span>
                      {opportunity.seats}
                    </p>
                  )}
                  {opportunity.deadline && (
                    <p className="rounded-lg border border-white/[0.04] bg-white/[0.03] p-2 text-gray-300">
                      <span className="text-gray-500">Deadline: </span>
                      {new Date(`${opportunity.deadline}T00:00:00`).toLocaleDateString()}
                    </p>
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

                {existingInterest ? (
                  <p className="mt-auto rounded-xl border border-white/[0.06] bg-white/[0.03] px-3 py-2 text-xs text-gray-300">
                    Request status:{" "}
                    <span className="font-semibold text-white">
                      {statusLabels[existingInterest.status]}
                    </span>
                  </p>
                ) : activeOpportunityId === opportunity.id ? (
                  <form
                    onSubmit={(event) => void submitInterest(event, opportunity.id)}
                    className="mt-auto space-y-3"
                  >
                    <label className="block text-xs text-gray-400">
                      Message to the Industry publisher
                      <textarea
                        required
                        minLength={10}
                        maxLength={2000}
                        rows={3}
                        value={message}
                        onChange={(event) => setMessage(event.target.value)}
                        className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
                      />
                    </label>
                    <div className="flex gap-2">
                      <button
                        disabled={busy}
                        className="rounded-xl bg-pink-400 px-3 py-2 text-sm font-semibold text-gray-950 disabled:opacity-50"
                      >
                        {busy ? "Sending..." : "Send interest request"}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setActiveOpportunityId("");
                          setMessage("");
                        }}
                        className="rounded-xl border border-white/10 px-3 py-2 text-sm text-gray-300"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => setActiveOpportunityId(opportunity.id)}
                    className="mt-auto w-full rounded-xl bg-white/[0.06] py-2.5 text-sm font-semibold text-white hover:bg-pink-400 hover:text-gray-950"
                  >
                    Express interest
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}

      {interests.length > 0 && (
        <section className="space-y-3">
          <h4 className="font-semibold text-white">Your interest requests</h4>
          {interests.map((interest) => {
            const busy = busyId === interest.id;
            return (
              <article
                key={interest.id}
                className="flex flex-col gap-3 rounded-xl border border-white/[0.06] bg-[#161B27] p-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <h5 className="truncate text-sm font-semibold text-white">
                    {interest.opportunity.title}
                  </h5>
                  <p className="mt-1 text-xs text-gray-500">
                    {interest.opportunity.company.name} ·{" "}
                    {statusLabels[interest.status]}
                    {interest.opportunity.status === "CLOSED"
                      ? " · Listing closed"
                      : ""}
                  </p>
                  <p className="mt-2 whitespace-pre-wrap text-sm text-gray-400">
                    {interest.message}
                  </p>
                </div>
                {interest.status === "PENDING" && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void withdrawInterest(interest.id)}
                    className="rounded-lg border border-white/10 px-3 py-2 text-xs text-gray-300 hover:bg-white/[0.06] disabled:opacity-50"
                  >
                    {busy ? "Withdrawing..." : "Withdraw"}
                  </button>
                )}
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
