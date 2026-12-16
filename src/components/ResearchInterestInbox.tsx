import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../api";

type InterestStatus = "PENDING" | "ACCEPTED" | "DECLINED" | "WITHDRAWN";
type ResearchInterest = {
  id: string;
  message: string;
  status: InterestStatus;
  createdAt: string;
  academician: { name: string; department: string | null };
  opportunity: { id: string; title: string };
};

const statusLabels: Record<InterestStatus, string> = {
  PENDING: "Pending review",
  ACCEPTED: "Accepted",
  DECLINED: "Declined",
  WITHDRAWN: "Withdrawn",
};

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export default function ResearchInterestInbox() {
  const [interests, setInterests] = useState<ResearchInterest[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadInterests = useCallback(async () => {
    setError("");
    try {
      const result = await apiRequest<{ interests: ResearchInterest[] }>(
        "/research-interests/inbox",
      );
      setInterests(result.interests);
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Could not load research interest requests."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInterests();
  }, [loadInterests]);

  async function decide(interestId: string, status: "ACCEPTED" | "DECLINED") {
    setBusyId(interestId);
    setError("");
    setNotice("");
    try {
      await apiRequest(
        `/research-interests/${encodeURIComponent(interestId)}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({ status }),
        },
      );
      setNotice(status === "ACCEPTED" ? "Interest request accepted." : "Interest request declined.");
      await loadInterests();
    } catch (requestError) {
      setError(
        getErrorMessage(requestError, "Could not update the interest request."),
      );
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="space-y-5">
      <header>
        <h3 className="text-sm font-bold text-white">Research Interest Requests</h3>
        <p className="mt-1 text-xs leading-relaxed text-gray-500">
          Post Research-type listings from Post Opportunity, then review
          Academician messages here. Requests show the Academician’s name and
          department, not contact details.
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
          Loading research interest requests...
        </p>
      ) : interests.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-white/10 bg-[#161B27] p-6 text-sm text-gray-400">
          No Academician interest requests have been submitted for your Research
          listings.
        </p>
      ) : (
        <div className="space-y-3">
          {interests.map((interest) => {
            const busy = busyId === interest.id;
            return (
              <article
                key={interest.id}
                className="space-y-3 rounded-2xl border border-white/[0.06] bg-[#161B27] p-5"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h4 className="font-semibold text-white">
                      {interest.academician.name}
                    </h4>
                    <p className="mt-1 text-xs text-gray-500">
                      {interest.academician.department || "Department not provided"}
                    </p>
                    <p className="mt-2 text-sm text-pink-200">
                      {interest.opportunity.title}
                    </p>
                  </div>
                  <span className="w-fit rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs text-gray-300">
                    {statusLabels[interest.status]}
                  </span>
                </div>

                <p className="whitespace-pre-wrap rounded-xl border border-white/[0.04] bg-white/[0.02] p-3 text-sm leading-relaxed text-gray-300">
                  {interest.message}
                </p>

                {interest.status === "PENDING" && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void decide(interest.id, "ACCEPTED")}
                      className="rounded-xl bg-emerald-400 px-3 py-2 text-sm font-semibold text-gray-950 disabled:opacity-50"
                    >
                      {busy ? "Updating..." : "Accept"}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void decide(interest.id, "DECLINED")}
                      className="rounded-xl border border-white/10 px-3 py-2 text-sm text-gray-300 hover:bg-white/[0.06] disabled:opacity-50"
                    >
                      Decline
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
