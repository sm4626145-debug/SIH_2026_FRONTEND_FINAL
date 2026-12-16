import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { apiRequest } from "../api";

type CandidateData = {
  id: string;
  name: string;
  email: string;
  candidateId: string;
  university: string;
  course: string;
  studyYear: string;
  bio: string;
  location: string;
  skills: string[];
  employerSearchable: boolean;
};

type CandidateProfileResponse = {
  user: {
    id: string;
    name: string;
    email: string;
    profile: Record<string, unknown> | null;
  };
};

type CandidateApplication = {
  id: string;
  status: string;
  createdAt: string;
  opportunity: { id: string; title: string; company: string };
};

type CandidateApplicationResponse = {
  applications: CandidateApplication[];
};

type OpportunityListing = {
  id: string;
  title: string;
  kind: string;
  skills: string[];
  stipend: string | null;
  company: { name: string };
  createdAt: string;
};

type CandidateAssessmentAttempt = {
  id: string;
  type: "SELF_RATING" | "KNOWLEDGE_CHECK";
  score: number;
  maxScore: number;
  createdAt: string;
};

type CandidateDashboardProps = {
  userName: string;
  userEmail: string;
  onOpenProfile: () => void;
  onBrowseOpportunities: () => void;
};

function readCandidateData(response: CandidateProfileResponse): CandidateData {
  const profile = response.user.profile;
  if (!profile || !Array.isArray(profile.skills) || !profile.skills.every((skill) => typeof skill === "string")) {
    throw new Error("Your candidate profile could not be loaded.");
  }

  const text = (key: string) => {
    const value = profile[key];
    return typeof value === "string" ? value : "";
  };

  return {
    id: response.user.id,
    name: response.user.name,
    email: response.user.email,
    candidateId: text("candidateId"),
    university: text("university"),
    course: text("course"),
    studyYear: text("studyYear"),
    bio: text("bio"),
    location: text("location"),
    skills: profile.skills,
    employerSearchable: profile.employerSearchable === true,
  };
}

function useCandidateData() {
  const [candidate, setCandidate] = useState<CandidateData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadCandidate = useCallback(async () => {
    setError("");
    try {
      const response = await apiRequest<CandidateProfileResponse>("/profiles/me");
      setCandidate(readCandidateData(response));
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not load your profile.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCandidate();
  }, [loadCandidate]);

  return { candidate, setCandidate, loading, error, setError, loadCandidate };
}

function profileCompletion(candidate: CandidateData): number {
  const completed = [
    candidate.candidateId,
    candidate.university,
    candidate.course,
    candidate.studyYear,
    candidate.bio,
    candidate.location,
    candidate.skills.length > 0 ? "skills" : "",
  ].filter(Boolean).length;
  return Math.round((completed / 7) * 100);
}

export function CandidateDashboard({
  userName,
  userEmail,
  onOpenProfile,
  onBrowseOpportunities,
}: CandidateDashboardProps) {
  const { candidate, loading, error } = useCandidateData();
  const [applications, setApplications] = useState<CandidateApplication[] | null>(null);
  const [applicationError, setApplicationError] = useState("");
  const [opportunities, setOpportunities] = useState<OpportunityListing[] | null>(null);
  const [opportunitiesError, setOpportunitiesError] = useState("");
  const [assessmentAttempts, setAssessmentAttempts] = useState<CandidateAssessmentAttempt[] | null>(null);
  const [assessmentError, setAssessmentError] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest<CandidateApplicationResponse>("/applications/mine")
      .then(({ applications }) => {
        if (active) setApplications(applications);
      })
      .catch((requestError: unknown) => {
        if (active) {
          setApplicationError(
            requestError instanceof Error
              ? requestError.message
              : "Could not load your applications.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    apiRequest<{ attempts: CandidateAssessmentAttempt[] }>("/assessments")
      .then(({ attempts }) => {
        if (active) setAssessmentAttempts(attempts);
      })
      .catch((requestError: unknown) => {
        if (active) {
          setAssessmentError(
            requestError instanceof Error
              ? requestError.message
              : "Could not load assessment progress.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    apiRequest<{ opportunities: OpportunityListing[] }>("/opportunities")
      .then(({ opportunities }) => {
        if (active) setOpportunities(opportunities);
      })
      .catch((requestError: unknown) => {
        if (active) {
          setOpportunitiesError(
            requestError instanceof Error
              ? requestError.message
              : "Could not load opportunities.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return <p className="text-sm text-gray-400">Loading your profile...</p>;
  }
  if (error || !candidate) {
    return (
      <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
        {error || "Your profile is unavailable."}
      </p>
    );
  }

  const name = candidate.name || userName;
  const completion = profileCompletion(candidate);
  const checklist = [
    { label: "Candidate ID", done: Boolean(candidate.candidateId.trim()) },
    { label: "University", done: Boolean(candidate.university.trim()) },
    { label: "Course", done: Boolean(candidate.course.trim()) },
    { label: "Study year", done: Boolean(candidate.studyYear.trim()) },
    { label: "About me", done: Boolean(candidate.bio.trim()) },
    { label: "Location", done: Boolean(candidate.location.trim()) },
    { label: "At least one skill", done: candidate.skills.length > 0 },
  ];
  const normalizedSkills = new Set(
    candidate.skills.map((skill) => skill.trim().toLowerCase()).filter(Boolean),
  );
  const recommendedOpportunities =
    opportunities && normalizedSkills.size > 0
      ? opportunities
          .map((opportunity) => ({
            ...opportunity,
            matchingSkills: opportunity.skills.filter((skill) =>
              normalizedSkills.has(skill.trim().toLowerCase()),
            ),
          }))
          .filter((opportunity) => opportunity.matchingSkills.length > 0)
          .sort((left, right) => {
            const skillDifference =
              right.matchingSkills.length - left.matchingSkills.length;
            return skillDifference !== 0
              ? skillDifference
              : new Date(right.createdAt).getTime() -
                  new Date(left.createdAt).getTime();
          })
          .slice(0, 3)
      : [];

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-[#22D3EE]">
            Welcome, {name.split(" ")[0] || "Candidate"}
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Your dashboard shows the information saved to your account.
          </p>
          <p className="mt-1 text-xs text-gray-600">{candidate.email || userEmail}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={onOpenProfile}
            className="rounded-xl bg-[#22D3EE] px-4 py-2.5 text-sm font-bold text-gray-950 hover:bg-cyan-200"
          >
            Edit my profile
          </button>
          <button
            onClick={onBrowseOpportunities}
            className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-semibold text-gray-200 hover:bg-white/[0.05]"
          >
            Browse opportunities
          </button>
        </div>
      </header>

      <section className="grid gap-4 sm:grid-cols-3">
        {[
          {
            label: "Profile completion",
            value: `${completion}%`,
            note: "Based on the details you’ve added",
            color: "#4ADE80",
          },
          {
            label: "Skills in profile",
            value: String(candidate.skills.length),
            note: "Skills you entered",
            color: "#818CF8",
          },
          {
            label: "Applications",
            value: applications === null ? "—" : String(applications.length),
            note: applicationError || "Applications submitted from this account",
            color: "#FBBF24",
          },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl border border-white/[0.06] bg-[#161B27] p-5"
          >
            <p className="text-xs text-gray-500">{stat.label}</p>
            <p className="mt-2 text-2xl font-bold" style={{ color: stat.color }}>
              {stat.value}
            </p>
            <p className="mt-1 text-xs text-gray-600">{stat.note}</p>
          </div>
        ))}
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <article className="rounded-2xl border border-white/[0.06] bg-[#161B27] p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-semibold text-white">Profile checklist</h3>
              <p className="mt-1 text-xs text-gray-500">
                Add the details employers need to learn about you.
              </p>
            </div>
            <span className="text-sm font-bold text-emerald-300">{completion}%</span>
          </div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className="h-full rounded-full bg-emerald-400 transition-all"
              style={{ width: `${completion}%` }}
            />
          </div>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {checklist.map((item) => (
              <li key={item.label} className="flex items-center gap-2 text-sm">
                <span
                  aria-hidden="true"
                  className={item.done ? "text-emerald-300" : "text-gray-600"}
                >
                  {item.done ? "✓" : "○"}
                </span>
                <span className={item.done ? "text-gray-300" : "text-gray-500"}>
                  {item.label}
                </span>
              </li>
            ))}
          </ul>
          {completion < 100 && (
            <button
              onClick={onOpenProfile}
              className="mt-4 text-xs font-semibold text-cyan-300 hover:text-cyan-200"
            >
              Complete your profile →
            </button>
          )}
        </article>

        <article className="rounded-2xl border border-white/[0.06] bg-[#161B27] p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-semibold text-white">Recent applications</h3>
              <p className="mt-1 text-xs text-gray-500">
                Your latest activity from real applications.
              </p>
            </div>
            {applications && (
              <span className="rounded-full bg-amber-400/10 px-2.5 py-1 text-xs text-amber-200">
                {applications.length} total
              </span>
            )}
          </div>
          {applicationError ? (
            <p role="alert" className="mt-4 text-sm text-red-300">{applicationError}</p>
          ) : applications === null ? (
            <p className="mt-4 text-sm text-gray-500">Loading applications...</p>
          ) : applications.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-white/10 p-4">
              <p className="text-sm text-gray-400">No applications yet.</p>
              <button
                onClick={onBrowseOpportunities}
                className="mt-2 text-xs font-semibold text-cyan-300 hover:text-cyan-200"
              >
                Explore opportunities →
              </button>
            </div>
          ) : (
            <ul className="mt-3 divide-y divide-white/[0.05]">
              {applications.slice(0, 3).map((application) => (
                <li
                  key={application.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-white">
                      {application.opportunity.title}
                    </p>
                    <p className="mt-1 truncate text-xs text-gray-500">
                      {application.opportunity.company} ·{" "}
                      {new Date(application.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-cyan-400/10 px-2.5 py-1 text-[10px] font-semibold text-cyan-200">
                    {application.status.replace(/_/g, " ")}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </article>

        <article className="rounded-2xl border border-white/[0.06] bg-[#161B27] p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-semibold text-white">Opportunities for your skills</h3>
              <p className="mt-1 text-xs text-gray-500">
                Live listings ranked by exact skill matches in your profile.
              </p>
            </div>
            <button
              onClick={onBrowseOpportunities}
              className="shrink-0 text-xs font-semibold text-cyan-300 hover:text-cyan-200"
            >
              Browse all →
            </button>
          </div>
          {opportunitiesError ? (
            <p role="alert" className="mt-4 text-sm text-red-300">{opportunitiesError}</p>
          ) : opportunities === null ? (
            <p className="mt-4 text-sm text-gray-500">Loading live opportunities...</p>
          ) : normalizedSkills.size === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-white/10 p-4">
              <p className="text-sm text-gray-400">
                Add skills to your profile to find relevant opportunities.
              </p>
              <button
                onClick={onOpenProfile}
                className="mt-2 text-xs font-semibold text-cyan-300 hover:text-cyan-200"
              >
                Add skills →
              </button>
            </div>
          ) : recommendedOpportunities.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-white/10 p-4 text-sm text-gray-400">
              No current listings match your profile skills. Browse all live listings to see what’s available.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-white/[0.05]">
              {recommendedOpportunities.map((opportunity) => (
                <li key={opportunity.id} className="py-3">
                  <p className="text-sm font-semibold text-white">{opportunity.title}</p>
                  <p className="mt-1 text-xs text-gray-500">
                    {opportunity.company.name}
                    {opportunity.stipend ? ` · ${opportunity.stipend}` : ""}
                  </p>
                  <p className="mt-2 text-xs text-emerald-300">
                    {opportunity.matchingSkills.length} matching skill
                    {opportunity.matchingSkills.length === 1 ? "" : "s"}:{" "}
                    {opportunity.matchingSkills.join(", ")}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </article>

        <article className="rounded-2xl border border-white/[0.06] bg-[#161B27] p-5">
          <h3 className="font-semibold text-white">Skill progress</h3>
          <p className="mt-1 text-xs text-gray-500">
            Progress based on your saved assessment attempts.
          </p>
          {assessmentError ? (
            <p role="alert" className="mt-4 text-sm text-red-300">{assessmentError}</p>
          ) : assessmentAttempts === null ? (
            <p className="mt-4 text-sm text-gray-500">Loading saved progress...</p>
          ) : assessmentAttempts.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-white/10 p-4">
              <p className="text-sm text-gray-400">No saved assessments yet.</p>
              <p className="mt-1 text-xs text-gray-600">
                Complete a self-assessment or knowledge check in Skill Zone to
                start your progress history.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {assessmentAttempts.slice(0, 4).map((attempt) => {
                const percent = Math.round(
                  (attempt.score / attempt.maxScore) * 100,
                );
                return (
                  <div key={attempt.id}>
                    <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                      <span className="text-gray-400">
                        {attempt.type === "SELF_RATING"
                          ? "Self-assessment"
                          : "Knowledge check"}
                      </span>
                      <span className="text-cyan-200">
                        {attempt.score}/{attempt.maxScore} · {percent}%
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                      <div
                        className="h-full rounded-full bg-cyan-400"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                    <p className="mt-1 text-[10px] text-gray-600">
                      {new Date(attempt.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </article>
      </section>
    </div>
  );
}

export default function CandidateProfileEditor() {
  const {
    candidate,
    setCandidate,
    loading,
    error,
    setError,
    loadCandidate,
  } = useCandidateData();
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [skillsText, setSkillsText] = useState("");

  useEffect(() => {
    if (candidate) setSkillsText(candidate.skills.join(", "));
  }, [candidate]);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!candidate) return;

    const skills = skillsText
      .split(",")
      .map((skill) => skill.trim())
      .filter(Boolean);

    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await apiRequest<CandidateProfileResponse>("/profiles/candidate", {
        method: "PATCH",
        body: JSON.stringify({
          candidateId: candidate.candidateId,
          university: candidate.university,
          course: candidate.course || null,
          studyYear: candidate.studyYear || null,
          bio: candidate.bio || null,
          location: candidate.location || null,
          skills,
          employerSearchable: candidate.employerSearchable,
        }),
      });
      setCandidate(readCandidateData(response));
      setNotice("Your profile was saved.");
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not save your profile.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <p className="text-sm text-gray-400">Loading your profile...</p>;
  }
  if (!candidate) {
    return (
      <div className="space-y-3">
        <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error || "Your profile is unavailable."}
        </p>
        <button
          onClick={() => void loadCandidate()}
          className="rounded-lg border border-white/10 px-3 py-2 text-sm text-gray-300 hover:bg-white/5"
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <h2 className="text-2xl font-bold text-[#34D399]">My profile</h2>
        <p className="mt-1 text-sm text-gray-500">
          Update your details. They are saved to your SkillBridge account.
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

      <label className="flex items-start gap-3 rounded-xl border border-cyan-400/15 bg-cyan-400/[0.04] p-4">
        <input
          type="checkbox"
          checked={candidate.employerSearchable}
          onChange={(event) =>
            setCandidate({
              ...candidate,
              employerSearchable: event.target.checked,
            })
          }
          className="mt-0.5 accent-cyan-400"
        />
        <span>
          <span className="block text-sm font-semibold text-white">
            Show my profile in Industry Candidate Search
          </span>
          <span className="mt-1 block text-xs leading-relaxed text-gray-400">
            Optional. When enabled, approved employers can find your name,
            education, skills, bio, and location. Your email and Candidate ID
            are never shown in search. Save your profile to apply this setting;
            you can turn it off at any time.
          </span>
        </span>
      </label>

      <form
        onSubmit={(event) => void saveProfile(event)}
        className="space-y-5 rounded-2xl border border-white/[0.06] bg-[#161B27] p-5 sm:p-7"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-xs font-medium text-gray-400">
            Full name
            <input
              readOnly
              value={candidate.name}
              className="mt-1.5 w-full cursor-not-allowed rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5 text-sm text-gray-500"
            />
          </label>
          <label className="block text-xs font-medium text-gray-400">
            Account email
            <input
              readOnly
              value={candidate.email}
              className="mt-1.5 w-full cursor-not-allowed rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5 text-sm text-gray-500"
            />
          </label>
          <label className="block text-xs font-medium text-gray-400">
            Candidate ID
            <input
              required
              maxLength={100}
              value={candidate.candidateId}
              onChange={(event) =>
                setCandidate({ ...candidate, candidateId: event.target.value })
              }
              className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
            />
          </label>
          <label className="block text-xs font-medium text-gray-400">
            University / Institution
            <input
              required
              minLength={2}
              maxLength={191}
              value={candidate.university}
              onChange={(event) =>
                setCandidate({ ...candidate, university: event.target.value })
              }
              className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
            />
          </label>
          <label className="block text-xs font-medium text-gray-400">
            Course / program
            <input
              maxLength={191}
              value={candidate.course}
              onChange={(event) =>
                setCandidate({ ...candidate, course: event.target.value })
              }
              className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
              placeholder="e.g. B.Tech Computer Science"
            />
          </label>
          <label className="block text-xs font-medium text-gray-400">
            Study year
            <select
              value={candidate.studyYear}
              onChange={(event) =>
                setCandidate({ ...candidate, studyYear: event.target.value })
              }
              className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-[#111620] px-3 py-2.5 text-sm text-white"
            >
              <option value="">Select year</option>
              {["1st Year", "2nd Year", "3rd Year", "4th Year", "Graduate"].map(
                (year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ),
              )}
            </select>
          </label>
          <label className="block text-xs font-medium text-gray-400 sm:col-span-2">
            Location
            <input
              maxLength={191}
              value={candidate.location}
              onChange={(event) =>
                setCandidate({ ...candidate, location: event.target.value })
              }
              className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
              placeholder="City, State"
            />
          </label>
          <label className="block text-xs font-medium text-gray-400 sm:col-span-2">
            About me
            <textarea
              maxLength={5000}
              rows={4}
              value={candidate.bio}
              onChange={(event) =>
                setCandidate({ ...candidate, bio: event.target.value })
              }
              className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
              placeholder="Write a short introduction about your interests and goals."
            />
          </label>
          <label className="block text-xs font-medium text-gray-400 sm:col-span-2">
            Skills
            <input
              maxLength={8100}
              value={skillsText}
              onChange={(event) => setSkillsText(event.target.value)}
              className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
              placeholder="React, Java, SQL"
            />
            <span className="mt-1 block text-[11px] text-gray-600">
              Separate skills with commas.
            </span>
          </label>
        </div>

        <button
          disabled={saving}
          className="rounded-xl bg-[#34D399] px-5 py-3 text-sm font-bold text-gray-950 hover:bg-emerald-300 disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save profile"}
        </button>
      </form>
    </div>
  );
}
