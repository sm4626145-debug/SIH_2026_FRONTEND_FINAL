import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import type { ApiRole } from "../api";
import { apiRequest } from "../api";

type ChallengeStatus = "OPEN" | "CLOSED" | "CANCELLED";
type EntryType = "INDIVIDUAL" | "TEAM";
type EntryStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "SHORTLISTED"
  | "SELECTED"
  | "REJECTED"
  | "WITHDRAWN";
type InvitationStatus = "PENDING" | "ACCEPTED" | "DECLINED";

type Challenge = {
  id: string;
  title: string;
  domain: string;
  description: string;
  prize: string | null;
  deadline: string;
  status: ChallengeStatus;
  companyName: string;
  createdAt: string;
};

type Entry = {
  id: string;
  isCaptain: boolean;
  type: EntryType;
  proposal: string;
  projectUrl: string | null;
  status: EntryStatus;
  createdAt: string;
  challenge: {
    id: string;
    title: string;
    deadline: string;
    status: ChallengeStatus;
    companyName: string;
  };
  teammates: {
    id: string;
    name: string;
    email: string;
    status: InvitationStatus;
  }[];
};

type ReviewEntry = {
  id: string;
  type: EntryType;
  proposal: string;
  projectUrl: string | null;
  status: Exclude<EntryStatus, "DRAFT" | "WITHDRAWN">;
  createdAt: string;
  captain: {
    name: string;
    profile: {
      university: string;
      course: string | null;
      studyYear: string | null;
    } | null;
  };
  teammates: {
    name: string;
    profile: {
      university: string;
      course: string | null;
      studyYear: string | null;
    } | null;
  }[];
};

type Invitation = {
  id: string;
  status: InvitationStatus;
  createdAt: string;
  captainName: string;
  entryStatus: EntryStatus;
  challenge: {
    id: string;
    title: string;
    deadline: string;
    companyName: string;
  };
};

type ChallengeForm = {
  title: string;
  domain: string;
  description: string;
  prize: string;
  deadline: string;
};

const emptyChallengeForm: ChallengeForm = {
  title: "",
  domain: "",
  description: "",
  prize: "",
  deadline: "",
};

const statusLabels: Record<
  ChallengeStatus | EntryStatus | InvitationStatus,
  string
> = {
  OPEN: "Open",
  CLOSED: "Closed",
  CANCELLED: "Cancelled",
  DRAFT: "Team draft",
  SUBMITTED: "Submitted",
  SHORTLISTED: "Shortlisted",
  SELECTED: "Selected",
  REJECTED: "Not selected",
  WITHDRAWN: "Withdrawn",
  PENDING: "Pending",
  ACCEPTED: "Accepted",
  DECLINED: "Declined",
};

const entryStatusTone: Record<EntryStatus, string> = {
  DRAFT: "text-amber-200 bg-amber-400/10",
  SUBMITTED: "text-sky-200 bg-sky-400/10",
  SHORTLISTED: "text-violet-200 bg-violet-400/10",
  SELECTED: "text-emerald-200 bg-emerald-400/10",
  REJECTED: "text-rose-200 bg-rose-400/10",
  WITHDRAWN: "text-gray-300 bg-gray-400/10",
};

function messageOf(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function formatDate(value: string): string {
  return new Date(value).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function splitEmails(value: string): string[] {
  return value
    .split(/[,\n;]/)
    .map((email) => email.trim())
    .filter(Boolean);
}

export default function InnovationChallenges({
  role,
}: {
  role: Extract<ApiRole, "INDUSTRY" | "CANDIDATE">;
}) {
  const isIndustry = role === "INDUSTRY";
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [reviewEntries, setReviewEntries] = useState<ReviewEntry[]>([]);
  const [selectedChallengeId, setSelectedChallengeId] = useState("");
  const [entryChallenge, setEntryChallenge] = useState<Challenge | null>(null);
  const [view, setView] = useState(
    isIndustry ? "My challenges" : "Discover",
  );
  const [challengeForm, setChallengeForm] =
    useState<ChallengeForm>(emptyChallengeForm);
  const [entryType, setEntryType] = useState<EntryType>("INDIVIDUAL");
  const [proposal, setProposal] = useState("");
  const [projectUrl, setProjectUrl] = useState("");
  const [teammateEmails, setTeammateEmails] = useState("");
  const [replacementEmails, setReplacementEmails] = useState<
    Record<string, string>
  >({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadData = useCallback(async () => {
    setError("");
    try {
      const { challenges: challengeResults } = await apiRequest<{
        challenges: Challenge[];
      }>("/challenges");
      setChallenges(challengeResults);
      if (!isIndustry) {
        const [entryResult, invitationResult] = await Promise.all([
          apiRequest<{ entries: Entry[] }>("/challenges/entries/mine"),
          apiRequest<{ invitations: Invitation[] }>(
            "/challenges/invitations/mine",
          ),
        ]);
        setEntries(entryResult.entries);
        setInvitations(invitationResult.invitations);
      }
    } catch (requestError) {
      setError(messageOf(requestError, "Could not load challenges."));
    } finally {
      setLoading(false);
    }
  }, [isIndustry]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function loadReviewEntries(challengeId: string) {
    setBusyId(challengeId);
    setError("");
    setNotice("");
    try {
      const { entries: result } = await apiRequest<{
        entries: ReviewEntry[];
      }>(`/challenges/${encodeURIComponent(challengeId)}/entries`);
      setReviewEntries(result);
      setSelectedChallengeId(challengeId);
    } catch (requestError) {
      setError(messageOf(requestError, "Could not load challenge entries."));
    } finally {
      setBusyId("");
    }
  }

  async function createChallenge(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await apiRequest("/challenges", {
        method: "POST",
        body: JSON.stringify({
          ...challengeForm,
          prize: challengeForm.prize.trim() || null,
          deadline: new Date(challengeForm.deadline).toISOString(),
        }),
      });
      setChallengeForm(emptyChallengeForm);
      setNotice("Challenge published and visible to candidates.");
      setView("My challenges");
      await loadData();
    } catch (requestError) {
      setError(messageOf(requestError, "Could not publish the challenge."));
    } finally {
      setSaving(false);
    }
  }

  async function updateChallengeStatus(
    challenge: Challenge,
    status: "CLOSED" | "CANCELLED",
  ) {
    const verb = status === "CLOSED" ? "close" : "cancel";
    if (!window.confirm(`${verb[0].toUpperCase()}${verb.slice(1)} “${challenge.title}”?`)) {
      return;
    }
    setBusyId(challenge.id);
    setError("");
    setNotice("");
    try {
      await apiRequest(
        `/challenges/${encodeURIComponent(challenge.id)}/status`,
        { method: "PATCH", body: JSON.stringify({ status }) },
      );
      setNotice(status === "CLOSED" ? "Challenge closed." : "Challenge cancelled.");
      await loadData();
    } catch (requestError) {
      setError(messageOf(requestError, `Could not ${verb} the challenge.`));
    } finally {
      setBusyId("");
    }
  }

  async function updateEntryStatus(
    entry: ReviewEntry,
    status: "SHORTLISTED" | "SELECTED" | "REJECTED",
  ) {
    setBusyId(entry.id);
    setError("");
    setNotice("");
    try {
      await apiRequest(`/challenges/entries/${encodeURIComponent(entry.id)}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setNotice(`Entry marked ${statusLabels[status].toLowerCase()}.`);
      if (selectedChallengeId) await loadReviewEntries(selectedChallengeId);
    } catch (requestError) {
      setError(messageOf(requestError, "Could not update this entry."));
    } finally {
      setBusyId("");
    }
  }

  async function createEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!entryChallenge) return;
    setSaving(true);
    setError("");
    setNotice("");
    const emails =
      entryType === "TEAM" ? splitEmails(teammateEmails) : [];
    try {
      await apiRequest(
        `/challenges/${encodeURIComponent(entryChallenge.id)}/entries`,
        {
          method: "POST",
          body: JSON.stringify({
            type: entryType,
            proposal,
            projectUrl: projectUrl.trim() || null,
            teammateEmails: emails,
          }),
        },
      );
      setEntryChallenge(null);
      setProposal("");
      setProjectUrl("");
      setTeammateEmails("");
      setNotice(
        entryType === "TEAM"
          ? "Team draft created. Invitees must accept before you submit the proposal."
          : "Your proposal has been submitted.",
      );
      setView("My entries");
      await loadData();
    } catch (requestError) {
      setError(messageOf(requestError, "Could not submit your entry."));
    } finally {
      setSaving(false);
    }
  }

  async function respondToInvitation(
    invitation: Invitation,
    decision: "ACCEPT" | "DECLINE",
  ) {
    setBusyId(invitation.id);
    setError("");
    setNotice("");
    try {
      await apiRequest(
        `/challenges/invitations/${encodeURIComponent(invitation.id)}/decision`,
        { method: "POST", body: JSON.stringify({ decision }) },
      );
      setNotice(
        decision === "ACCEPT"
          ? "Team invitation accepted."
          : "Team invitation declined.",
      );
      await loadData();
    } catch (requestError) {
      setError(messageOf(requestError, "Could not update the invitation."));
    } finally {
      setBusyId("");
    }
  }

  async function submitTeamEntry(entry: Entry) {
    setBusyId(entry.id);
    setError("");
    setNotice("");
    try {
      await apiRequest(
        `/challenges/entries/${encodeURIComponent(entry.id)}/submit`,
        { method: "POST" },
      );
      setNotice("Your team proposal has been submitted for review.");
      await loadData();
    } catch (requestError) {
      setError(messageOf(requestError, "Could not submit the team proposal."));
    } finally {
      setBusyId("");
    }
  }

  async function updateTeamInvitations(entry: Entry) {
    const emails = splitEmails(replacementEmails[entry.id] ?? "");
    setBusyId(entry.id);
    setError("");
    setNotice("");
    try {
      await apiRequest(
        `/challenges/entries/${encodeURIComponent(entry.id)}/invitations`,
        {
          method: "PUT",
          body: JSON.stringify({ teammateEmails: emails }),
        },
      );
      setNotice("Team invitations updated.");
      await loadData();
    } catch (requestError) {
      setError(messageOf(requestError, "Could not update team invitations."));
    } finally {
      setBusyId("");
    }
  }

  const candidateTabs = ["Discover", "My entries", "Invitations"];
  const industryTabs = ["My challenges", "Create challenge"];

  if (loading) {
    return <p className="text-sm text-gray-400">Loading innovation challenges...</p>;
  }

  return (
    <section className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-white">Innovation Challenges</h3>
          <p className="mt-1 text-sm text-gray-500">
            {isIndustry
              ? "Publish company challenges and review candidate proposals."
              : "Explore real company challenges, submit proposals, and collaborate in teams."}
          </p>
        </div>
        <nav className="flex flex-wrap gap-2" aria-label="Challenge sections">
          {(isIndustry ? industryTabs : candidateTabs).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setView(tab);
                setError("");
                setNotice("");
                setEntryChallenge(null);
              }}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
                view === tab
                  ? "border-pink-400/30 bg-pink-400/10 text-pink-200"
                  : "border-white/[0.06] text-gray-500 hover:text-gray-300"
              }`}
            >
              {tab}
            </button>
          ))}
        </nav>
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

      {isIndustry && view === "Create challenge" && (
        <form
          onSubmit={(event) => void createChallenge(event)}
          className="mx-auto max-w-2xl space-y-4 rounded-2xl border border-white/[0.06] bg-[#161B27] p-5"
        >
          <h4 className="font-semibold text-white">Publish a challenge</h4>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-xs text-gray-400">
              Challenge title
              <input
                required
                minLength={3}
                maxLength={191}
                value={challengeForm.title}
                onChange={(event) =>
                  setChallengeForm((current) => ({
                    ...current,
                    title: event.target.value,
                  }))
                }
                className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
              />
            </label>
            <label className="text-xs text-gray-400">
              Domain
              <input
                required
                minLength={2}
                maxLength={100}
                value={challengeForm.domain}
                onChange={(event) =>
                  setChallengeForm((current) => ({
                    ...current,
                    domain: event.target.value,
                  }))
                }
                placeholder="e.g. Climate technology"
                className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
              />
            </label>
          </div>
          <label className="block text-xs text-gray-400">
            Challenge description
            <textarea
              required
              minLength={20}
              maxLength={5000}
              rows={5}
              value={challengeForm.description}
              onChange={(event) =>
                setChallengeForm((current) => ({
                  ...current,
                  description: event.target.value,
                }))
              }
              className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-xs text-gray-400">
              Prize or recognition (optional)
              <input
                maxLength={191}
                value={challengeForm.prize}
                onChange={(event) =>
                  setChallengeForm((current) => ({
                    ...current,
                    prize: event.target.value,
                  }))
                }
                placeholder="e.g. Mentorship and demo day"
                className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
              />
            </label>
            <label className="text-xs text-gray-400">
              Submission deadline
              <input
                required
                type="datetime-local"
                value={challengeForm.deadline}
                onChange={(event) =>
                  setChallengeForm((current) => ({
                    ...current,
                    deadline: event.target.value,
                  }))
                }
                className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
              />
            </label>
          </div>
          <button
            disabled={saving}
            className="rounded-xl bg-pink-400 px-4 py-2.5 text-sm font-bold text-gray-950 disabled:opacity-50"
          >
            {saving ? "Publishing..." : "Publish challenge"}
          </button>
        </form>
      )}

      {isIndustry && view === "My challenges" && (
        <>
          {challenges.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-white/10 bg-[#161B27] p-6 text-sm text-gray-400">
              Your company has not published any challenges yet.
            </p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {challenges.map((challenge) => (
                <article
                  key={challenge.id}
                  className="flex flex-col gap-3 rounded-2xl border border-white/[0.06] bg-[#161B27] p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase text-pink-300">
                        {challenge.domain}
                      </p>
                      <h4 className="mt-1 font-bold text-white">{challenge.title}</h4>
                    </div>
                    <span className="rounded-full bg-white/[0.06] px-2.5 py-1 text-xs text-gray-300">
                      {statusLabels[challenge.status]}
                    </span>
                  </div>
                  <p className="line-clamp-3 whitespace-pre-wrap text-sm text-gray-400">
                    {challenge.description}
                  </p>
                  <p className="text-xs text-gray-500">
                    Deadline: {formatDate(challenge.deadline)}
                    {challenge.prize ? ` · ${challenge.prize}` : ""}
                  </p>
                  <div className="mt-auto flex flex-wrap gap-2 pt-2">
                    <button
                      type="button"
                      disabled={busyId === challenge.id}
                      onClick={() => void loadReviewEntries(challenge.id)}
                      className="rounded-lg bg-pink-400 px-3 py-2 text-xs font-semibold text-gray-950 disabled:opacity-50"
                    >
                      {busyId === challenge.id ? "Loading..." : "Review proposals"}
                    </button>
                    {challenge.status === "OPEN" && (
                      <>
                        <button
                          type="button"
                          disabled={busyId === challenge.id}
                          onClick={() => void updateChallengeStatus(challenge, "CLOSED")}
                          className="rounded-lg border border-white/10 px-3 py-2 text-xs text-gray-300 disabled:opacity-50"
                        >
                          Close
                        </button>
                        <button
                          type="button"
                          disabled={busyId === challenge.id}
                          onClick={() => void updateChallengeStatus(challenge, "CANCELLED")}
                          className="rounded-lg border border-rose-300/20 px-3 py-2 text-xs text-rose-200 disabled:opacity-50"
                        >
                          Cancel
                        </button>
                      </>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}

          {selectedChallengeId && (
            <section className="space-y-3 rounded-2xl border border-white/[0.06] bg-[#161B27] p-5">
              <h4 className="font-semibold text-white">Submitted proposals</h4>
              {reviewEntries.length === 0 ? (
                <p className="text-sm text-gray-400">
                  No proposals have been submitted for this challenge yet.
                </p>
              ) : (
                reviewEntries.map((entry) => (
                  <article
                    key={entry.id}
                    className="space-y-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-white">
                          {entry.type === "TEAM" ? "Team" : "Individual"} ·{" "}
                          {entry.captain.name}
                        </p>
                        <p className="mt-1 text-xs text-gray-500">
                          {entry.captain.profile?.university ?? "Institution not provided"}
                          {entry.captain.profile?.course
                            ? ` · ${entry.captain.profile.course}`
                            : ""}
                        </p>
                      </div>
                      <span className={`rounded-full px-2.5 py-1 text-xs ${entryStatusTone[entry.status]}`}>
                        {statusLabels[entry.status]}
                      </span>
                    </div>
                    {entry.teammates.length > 0 && (
                      <p className="text-xs text-gray-400">
                        Teammates: {entry.teammates.map((member) => member.name).join(", ")}
                      </p>
                    )}
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-gray-300">
                      {entry.proposal}
                    </p>
                    {entry.projectUrl && (
                      <a
                        href={entry.projectUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block text-xs text-cyan-200 hover:text-cyan-100"
                      >
                        Open project link
                      </a>
                    )}
                    <div className="flex flex-wrap gap-2">
                      {(
                        [
                          ["SHORTLISTED", "Shortlist"],
                          ["SELECTED", "Select"],
                          ["REJECTED", "Not selected"],
                        ] as const
                      ).map(([status, label]) => (
                        <button
                          key={status}
                          type="button"
                          disabled={busyId === entry.id || entry.status === status}
                          onClick={() => void updateEntryStatus(entry, status)}
                          className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-gray-300 disabled:opacity-40"
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </article>
                ))
              )}
            </section>
          )}
        </>
      )}

      {!isIndustry && view === "Discover" && (
        <>
          {entryChallenge ? (
            <form
              onSubmit={(event) => void createEntry(event)}
              className="space-y-4 rounded-2xl border border-pink-400/15 bg-[#161B27] p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h4 className="font-semibold text-white">
                    Submit to {entryChallenge.title}
                  </h4>
                  <p className="mt-1 text-xs text-gray-500">
                    Deadline: {formatDate(entryChallenge.deadline)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEntryChallenge(null)}
                  className="text-xs text-gray-400 hover:text-white"
                >
                  Close
                </button>
              </div>
              <label className="block text-xs text-gray-400">
                Entry type
                <select
                  value={entryType}
                  onChange={(event) =>
                    setEntryType(event.target.value as EntryType)
                  }
                  className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-[#111620] px-3 py-2.5 text-sm text-white"
                >
                  <option value="INDIVIDUAL">Individual</option>
                  <option value="TEAM">Team (2–5 candidates)</option>
                </select>
              </label>
              {entryType === "TEAM" && (
                <label className="block text-xs text-gray-400">
                  Teammate account emails (one to four, comma or line separated)
                  <textarea
                    required
                    rows={3}
                    value={teammateEmails}
                    onChange={(event) => setTeammateEmails(event.target.value)}
                    placeholder="teammate@example.com"
                    className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
                  />
                  <span className="mt-1 block text-gray-500">
                    Every teammate needs an active Candidate account and must accept the in-app invitation.
                  </span>
                </label>
              )}
              <label className="block text-xs text-gray-400">
                Proposal
                <textarea
                  required
                  minLength={20}
                  maxLength={5000}
                  rows={5}
                  value={proposal}
                  onChange={(event) => setProposal(event.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
                />
              </label>
              <label className="block text-xs text-gray-400">
                Project link (optional)
                <input
                  type="url"
                  maxLength={2048}
                  value={projectUrl}
                  onChange={(event) => setProjectUrl(event.target.value)}
                  placeholder="https://..."
                  className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
                />
              </label>
              <button
                disabled={saving}
                className="rounded-xl bg-pink-400 px-4 py-2.5 text-sm font-bold text-gray-950 disabled:opacity-50"
              >
                {saving
                  ? "Saving..."
                  : entryType === "TEAM"
                    ? "Create team draft"
                    : "Submit proposal"}
              </button>
            </form>
          ) : challenges.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-white/10 bg-[#161B27] p-6 text-sm text-gray-400">
              No open challenges are available right now.
            </p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {challenges.map((challenge) => {
                const existingEntry = entries.find(
                  (entry) => entry.challenge.id === challenge.id,
                );
                const invitation = invitations.find(
                  (item) => item.challenge.id === challenge.id,
                );
                return (
                  <article
                    key={challenge.id}
                    className="flex flex-col gap-3 rounded-2xl border border-white/[0.06] bg-[#161B27] p-5"
                  >
                  <div>
                    <p className="text-xs font-semibold uppercase text-pink-300">
                      {challenge.domain}
                    </p>
                    <h4 className="mt-1 font-bold text-white">{challenge.title}</h4>
                    <p className="mt-1 text-xs text-gray-500">
                      Hosted by {challenge.companyName}
                    </p>
                  </div>
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-gray-400">
                    {challenge.description}
                  </p>
                  <p className="text-xs text-gray-500">
                    Deadline: {formatDate(challenge.deadline)}
                    {challenge.prize ? ` · ${challenge.prize}` : ""}
                  </p>
                  <button
                    type="button"
                    disabled={invitation?.status === "DECLINED"}
                    onClick={() => {
                      if (existingEntry) {
                        setView("My entries");
                      } else if (invitation?.status === "PENDING") {
                        setView("Invitations");
                      } else if (invitation) {
                        setView("My entries");
                      } else {
                        setEntryChallenge(challenge);
                        setEntryType("INDIVIDUAL");
                        setProposal("");
                        setProjectUrl("");
                        setTeammateEmails("");
                      }
                    }}
                    className="mt-auto w-full rounded-xl bg-pink-400 py-2.5 text-sm font-semibold text-gray-950 hover:bg-pink-300 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {existingEntry
                      ? "View your entry"
                      : invitation?.status === "PENDING"
                        ? "Respond to invitation"
                        : invitation?.status === "ACCEPTED"
                          ? "View team entry"
                          : invitation?.status === "DECLINED"
                            ? "Invitation declined"
                            : "Participate"}
                  </button>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {!isIndustry && view === "My entries" && (
        entries.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-white/10 bg-[#161B27] p-6 text-sm text-gray-400">
            You haven’t submitted or started any challenge entries yet.
          </p>
        ) : (
          <div className="space-y-3">
            {entries.map((entry) => {
              const allAccepted =
                entry.type === "TEAM" &&
                entry.teammates.length > 0 &&
                entry.teammates.every((teammate) => teammate.status === "ACCEPTED");
              const canReplaceInvites =
                entry.isCaptain &&
                entry.status === "DRAFT" &&
                entry.teammates.some((teammate) => teammate.status === "DECLINED");
              return (
                <article
                  key={entry.id}
                  className="space-y-3 rounded-2xl border border-white/[0.06] bg-[#161B27] p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h4 className="font-semibold text-white">{entry.challenge.title}</h4>
                      <p className="mt-1 text-xs text-gray-500">
                        {entry.challenge.companyName} · {entry.type === "TEAM" ? (entry.isCaptain ? "Team captain" : "Team member") : "Individual"} · {formatDate(entry.createdAt)}
                      </p>
                    </div>
                    <span className={`rounded-full px-2.5 py-1 text-xs ${entryStatusTone[entry.status]}`}>
                      {statusLabels[entry.status]}
                    </span>
                  </div>
                  <p className="whitespace-pre-wrap text-sm text-gray-300">{entry.proposal}</p>
                  {entry.projectUrl && (
                    <a
                      href={entry.projectUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block text-xs text-cyan-200"
                    >
                      Open project link
                    </a>
                  )}
                  {entry.type === "TEAM" && (
                    <div className="space-y-2 border-t border-white/[0.05] pt-3">
                      <p className="text-xs font-medium text-gray-400">Team invitations</p>
                      {entry.teammates.map((teammate) => (
                        <p key={teammate.id} className="text-xs text-gray-400">
                          {teammate.name} · {teammate.email} · {statusLabels[teammate.status]}
                        </p>
                      ))}
                      {canReplaceInvites && (
                        <div className="space-y-2 pt-2">
                          <label className="block text-xs text-gray-400">
                            Replace the declined invitation or adjust your team (2–5 total)
                            <textarea
                              rows={2}
                              value={
                                replacementEmails[entry.id] ??
                                entry.teammates
                                  .filter((member) => member.status !== "DECLINED")
                                  .map((member) => member.email)
                                  .join("\n")
                              }
                              onChange={(event) =>
                                setReplacementEmails((current) => ({
                                  ...current,
                                  [entry.id]: event.target.value,
                                }))
                              }
                              className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2 text-sm text-white"
                            />
                          </label>
                          <button
                            type="button"
                            disabled={busyId === entry.id}
                            onClick={() => void updateTeamInvitations(entry)}
                            className="rounded-lg border border-white/10 px-3 py-2 text-xs text-gray-300 disabled:opacity-50"
                          >
                            Update invitations
                          </button>
                        </div>
                      )}
                      {entry.isCaptain && entry.status === "DRAFT" && allAccepted && (
                        <button
                          type="button"
                          disabled={busyId === entry.id}
                          onClick={() => void submitTeamEntry(entry)}
                          className="rounded-lg bg-pink-400 px-3 py-2 text-xs font-semibold text-gray-950 disabled:opacity-50"
                        >
                          {busyId === entry.id ? "Submitting..." : "Submit team proposal"}
                        </button>
                      )}
                      {entry.isCaptain && entry.status === "DRAFT" && !allAccepted && !canReplaceInvites && (
                        <p className="text-xs text-amber-200">
                          Proposal submission unlocks after every invitee accepts.
                        </p>
                      )}
                    </div>
                  )}
                  <p className="text-xs text-gray-500">
                    Deadline: {formatDate(entry.challenge.deadline)}
                  </p>
                </article>
              );
            })}
          </div>
        )
      )}

      {!isIndustry && view === "Invitations" && (
        invitations.filter((invitation) => invitation.status === "PENDING").length === 0 ? (
          <p className="rounded-2xl border border-dashed border-white/10 bg-[#161B27] p-6 text-sm text-gray-400">
            You have no pending team invitations.
          </p>
        ) : (
          <div className="space-y-3">
            {invitations
              .filter((invitation) => invitation.status === "PENDING")
              .map((invitation) => (
                <article
                  key={invitation.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/[0.06] bg-[#161B27] p-5"
                >
                  <div>
                    <h4 className="font-semibold text-white">
                      {invitation.challenge.title}
                    </h4>
                    <p className="mt-1 text-xs text-gray-400">
                      Invited by {invitation.captainName} · {invitation.challenge.companyName}
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                      Deadline: {formatDate(invitation.challenge.deadline)}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busyId === invitation.id}
                      onClick={() => void respondToInvitation(invitation, "ACCEPT")}
                      className="rounded-lg bg-emerald-400 px-3 py-2 text-xs font-semibold text-gray-950 disabled:opacity-50"
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      disabled={busyId === invitation.id}
                      onClick={() => void respondToInvitation(invitation, "DECLINE")}
                      className="rounded-lg border border-rose-300/20 px-3 py-2 text-xs text-rose-200 disabled:opacity-50"
                    >
                      Decline
                    </button>
                  </div>
                </article>
              ))}
          </div>
        )
      )}
    </section>
  );
}
