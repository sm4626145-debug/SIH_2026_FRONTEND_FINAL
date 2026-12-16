import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { apiRequest } from "../api";
import LearningPrograms from "./LearningPrograms";
import ResearchInterestInbox from "./ResearchInterestInbox";

const opportunityKinds = [
  "INTERNSHIP",
  "FULL_TIME",
  "APPRENTICESHIP",
  "PROJECT",
  "FDP",
  "FACULTY_INTERNSHIP",
  "CONSULTANCY",
  "RESEARCH",
] as const;
type OpportunityKind = (typeof opportunityKinds)[number];
const academicOpportunityKinds = [
  "FDP",
  "FACULTY_INTERNSHIP",
  "CONSULTANCY",
  "RESEARCH",
] as const;

type Opportunity = {
  id: string;
  title: string;
  kind: OpportunityKind;
  description: string;
  duration: string | null;
  stipend: string | null;
  location: string | null;
  deadline: string | null;
  seats: number | null;
  skills: string[];
  status: "OPEN" | "CLOSED";
  company: { id: string; name: string; sector: string | null };
  applicationCount: number;
  createdAt: string;
};

type CandidateApplication = {
  id: string;
  status: string;
  createdAt: string;
  opportunity: { id: string; title: string; company: string };
};

type EmployerApplication = {
  id: string;
  status: string;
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

type SearchableCandidate = {
  name: string;
  university: string;
  course: string | null;
  studyYear: string | null;
  bio: string | null;
  location: string | null;
  skills: string[];
};

type CandidateSearchFilters = {
  q: string;
  skill: string;
  university: string;
  course: string;
  studyYear: string;
  location: string;
};

type LiveOpportunitiesProps = {
  role: "Student" | "Industry";
};

const initialForm = {
  title: "",
  kind: "INTERNSHIP" as OpportunityKind,
  description: "",
  duration: "",
  stipend: "",
  location: "",
  deadline: "",
  seats: "",
  skills: "",
};

const emptyCandidateSearch: CandidateSearchFilters = {
  q: "",
  skill: "",
  university: "",
  course: "",
  studyYear: "",
  location: "",
};

const kindLabels: Record<OpportunityKind, string> = {
  INTERNSHIP: "Internship",
  FULL_TIME: "Full-time",
  APPRENTICESHIP: "Apprenticeship",
  PROJECT: "Project",
  FDP: "Faculty Development Program",
  FACULTY_INTERNSHIP: "Faculty Internship",
  CONSULTANCY: "Consultancy",
  RESEARCH: "Research Opportunity",
};

export default function LiveOpportunities({ role }: LiveOpportunitiesProps) {
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [candidateApplications, setCandidateApplications] = useState<
    CandidateApplication[]
  >([]);
  const [employerApplications, setEmployerApplications] = useState<
    EmployerApplication[]
  >([]);
  const [activeView, setActiveView] = useState(
    role === "Industry" ? "My listings" : "Opportunities",
  );
  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [applicationText, setApplicationText] = useState("");
  const [candidateFilters, setCandidateFilters] =
    useState<CandidateSearchFilters>(emptyCandidateSearch);
  const [candidates, setCandidates] = useState<SearchableCandidate[]>([]);
  const [candidateTotal, setCandidateTotal] = useState(0);
  const [candidatePage, setCandidatePage] = useState(1);
  const [candidateSearchLoading, setCandidateSearchLoading] = useState(false);
  const [candidateSearchLoaded, setCandidateSearchLoaded] = useState(false);
  const isEmployer = role === "Industry";
  const isFacultyOpportunity = academicOpportunityKinds.some(
    (kind) => kind === form.kind,
  );
  const tabs = isEmployer
    ? [
        "My listings",
        "Applicants",
        "Candidate Search",
        "Learning Programs",
        "Research Interests",
        "Post opportunity",
      ]
    : ["Opportunities", "My applications"];

  const loadData = useCallback(async () => {
    setError("");
    try {
      const opportunitiesResult = await apiRequest<{
        opportunities: Opportunity[];
      }>("/opportunities");
      setOpportunities(opportunitiesResult.opportunities);

      if (isEmployer) {
        const applicationsResult = await apiRequest<{
          applications: EmployerApplication[];
        }>("/applications/mine");
        setEmployerApplications(applicationsResult.applications);
      } else {
        const applicationsResult = await apiRequest<{
          applications: CandidateApplication[];
        }>("/applications/mine");
        setCandidateApplications(applicationsResult.applications);
      }
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not load opportunities.",
      );
    } finally {
      setLoading(false);
    }
  }, [isEmployer]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function applyToOpportunity(opportunityId: string) {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await apiRequest(`/opportunities/${encodeURIComponent(opportunityId)}/applications`, {
        method: "POST",
        body: JSON.stringify({ coverLetter: applicationText }),
      });
      setApplicationText("");
      setNotice("Application submitted.");
      await loadData();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not submit your application.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function createOpportunity(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    const skills = form.skills
      .split(",")
      .map((skill) => skill.trim())
      .filter(Boolean);

    try {
      await apiRequest("/opportunities", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          duration: form.duration || null,
          stipend: form.stipend || null,
          location: form.location || null,
          deadline: form.deadline || null,
          seats: form.seats ? Number(form.seats) : null,
          skills,
        }),
      });
      setForm(initialForm);
      setNotice("Opportunity published.");
      setActiveView("My listings");
      await loadData();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not publish the opportunity.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function updateApplicationStatus(
    applicationId: string,
    status: "UNDER_REVIEW" | "SHORTLISTED" | "REJECTED" | "ACCEPTED",
  ) {
    setSaving(true);
    setError("");
    try {
      await apiRequest(
        `/applications/${encodeURIComponent(applicationId)}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({ status }),
        },
      );
      await loadData();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not update the application.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function searchCandidates(event?: FormEvent<HTMLFormElement>, page = 1) {
    event?.preventDefault();
    setCandidateSearchLoading(true);
    setError("");
    setNotice("");
    const params = new URLSearchParams({ page: String(page) });
    for (const [key, value] of Object.entries(candidateFilters)) {
      if (value.trim()) params.set(key, value.trim());
    }
    try {
      const result = await apiRequest<{
        candidates: SearchableCandidate[];
        page: number;
        total: number;
      }>(`/industry/candidates?${params.toString()}`);
      setCandidates(result.candidates);
      setCandidatePage(result.page);
      setCandidateTotal(result.total);
      setCandidateSearchLoaded(true);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not search candidate profiles.",
      );
      setCandidates([]);
      setCandidateTotal(0);
      setCandidateSearchLoaded(false);
    } finally {
      setCandidateSearchLoading(false);
    }
  }

  const appliedOpportunityIds = new Set(
    candidateApplications.map((application) => application.opportunity.id),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#FB923C]">Opportunities</h2>
          <p className="mt-1 text-sm text-gray-500">
            {isEmployer
              ? "Publish roles and manage candidate applications."
              : "Live opportunities published by approved employers."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {tabs.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveView(tab)}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
                activeView === tab
                  ? "border-orange-400/30 bg-orange-400/10 text-orange-300"
                  : "border-white/[0.06] text-gray-500 hover:text-gray-300"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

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
        <p className="text-sm text-gray-400">Loading opportunities...</p>
      ) : activeView === "Learning Programs" && isEmployer ? (
        <LearningPrograms role="INDUSTRY" />
      ) : activeView === "Research Interests" && isEmployer ? (
        <ResearchInterestInbox />
      ) : activeView === "Candidate Search" ? (
        <section className="space-y-5">
          <div className="rounded-xl border border-cyan-400/15 bg-cyan-400/[0.04] p-4 text-xs leading-relaxed text-cyan-100/80">
            Search only includes candidates who chose to make their profile
            visible to employers. Email and Candidate ID are not included.
          </div>
          <form
            onSubmit={(event) => void searchCandidates(event, 1)}
            className="grid gap-3 rounded-2xl border border-white/[0.06] bg-[#161B27] p-5 sm:grid-cols-2 lg:grid-cols-3"
          >
            {(
              [
                ["q", "Name or keyword", "Search name, education, bio, or skills"],
                ["skill", "Skill", "e.g. React"],
                ["university", "University", "University or institution"],
                ["course", "Course", "e.g. Computer Science"],
                ["studyYear", "Study year", "e.g. 3rd Year"],
                ["location", "Location", "City, state, or region"],
              ] as const
            ).map(([key, label, placeholder]) => (
              <label key={key} className="text-xs text-gray-400">
                {label}
                <input
                  value={candidateFilters[key]}
                  onChange={(event) =>
                    setCandidateFilters((current) => ({
                      ...current,
                      [key]: event.target.value,
                    }))
                  }
                  maxLength={key === "skill" ? 80 : 191}
                  placeholder={placeholder}
                  className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white placeholder:text-gray-600"
                />
              </label>
            ))}
            <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-3">
              <button
                disabled={candidateSearchLoading}
                className="rounded-xl bg-cyan-400 px-4 py-2.5 text-sm font-bold text-gray-950 disabled:opacity-50"
              >
                {candidateSearchLoading ? "Searching..." : "Search candidates"}
              </button>
              <button
                type="button"
                disabled={candidateSearchLoading}
                onClick={() => {
                  setCandidateFilters(emptyCandidateSearch);
                  setCandidates([]);
                  setCandidateTotal(0);
                  setCandidateSearchLoaded(false);
                  setCandidatePage(1);
                  setError("");
                }}
                className="rounded-xl border border-white/10 px-4 py-2.5 text-sm text-gray-300 disabled:opacity-50"
              >
                Clear filters
              </button>
            </div>
          </form>

          {candidateSearchLoaded && (
            <div className="space-y-3">
              <p className="text-sm text-gray-400" aria-live="polite">
                {candidateTotal} opted-in candidate
                {candidateTotal === 1 ? "" : "s"} found
              </p>
              {candidates.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-white/10 bg-[#161B27] p-6 text-sm text-gray-400">
                  No opted-in candidates matched those filters.
                </p>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {candidates.map((candidate, index) => (
                    <article
                      key={`${candidate.name}-${index}`}
                      className="space-y-3 rounded-2xl border border-white/[0.06] bg-[#161B27] p-5"
                    >
                      <div>
                        <h3 className="font-semibold text-white">{candidate.name}</h3>
                        <p className="mt-1 text-sm text-cyan-200">
                          {candidate.course || "Course not provided"}
                          {candidate.studyYear ? ` · ${candidate.studyYear}` : ""}
                        </p>
                        <p className="mt-1 text-xs text-gray-500">
                          {candidate.university}
                          {candidate.location ? ` · ${candidate.location}` : ""}
                        </p>
                      </div>
                      {candidate.skills.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {candidate.skills.map((skill) => (
                            <span
                              key={skill}
                              className="rounded-full border border-white/[0.06] bg-white/[0.04] px-2.5 py-1 text-xs text-gray-300"
                            >
                              {skill}
                            </span>
                          ))}
                        </div>
                      )}
                      {candidate.bio && (
                        <p className="whitespace-pre-wrap text-sm leading-relaxed text-gray-400">
                          {candidate.bio}
                        </p>
                      )}
                    </article>
                  ))}
                </div>
              )}
              {candidateTotal > 20 && (
                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    disabled={candidatePage <= 1 || candidateSearchLoading}
                    onClick={() => void searchCandidates(undefined, candidatePage - 1)}
                    className="rounded-lg border border-white/10 px-3 py-2 text-xs text-gray-300 disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <span className="text-xs text-gray-500">
                    Page {candidatePage} of {Math.ceil(candidateTotal / 20)}
                  </span>
                  <button
                    type="button"
                    disabled={
                      candidatePage >= Math.ceil(candidateTotal / 20) ||
                      candidateSearchLoading
                    }
                    onClick={() => void searchCandidates(undefined, candidatePage + 1)}
                    className="rounded-lg border border-white/10 px-3 py-2 text-xs text-gray-300 disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      ) : activeView === "Post opportunity" ? (
        <form
          onSubmit={(event) => void createOpportunity(event)}
          className="mx-auto max-w-2xl space-y-4 rounded-2xl border border-white/[0.06] bg-[#161B27] p-6"
        >
          <h3 className="font-bold text-white">Post a new opportunity</h3>
          <label className="block text-xs text-gray-400">
            {isFacultyOpportunity ? "Opportunity title" : "Role title"}
            <input
              required
              minLength={3}
              maxLength={191}
              value={form.title}
              onChange={(event) =>
                setForm((current) => ({ ...current, title: event.target.value }))
              }
              className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
              placeholder={
                isFacultyOpportunity
                  ? "e.g. FDP on AI/ML for Engineering Faculty"
                  : "e.g. Full Stack Developer Intern"
              }
            />
          </label>
          <label className="block text-xs text-gray-400">
            Opportunity type
            <select
              value={form.kind}
              onChange={(event) => {
                const selectedKind = opportunityKinds.find(
                  (kind) => kind === event.target.value,
                );
                if (selectedKind) {
                  setForm((current) => ({
                    ...current,
                    kind: selectedKind,
                    ...(academicOpportunityKinds.some((kind) => kind === selectedKind)
                      ? {}
                      : { deadline: "", seats: "" }),
                  }));
                }
              }}
              className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-[#111620] px-3 py-2.5 text-sm text-white"
            >
              {opportunityKinds.map((kind) => (
                <option key={kind} value={kind}>
                  {kindLabels[kind]}
                </option>
              ))}
            </select>
          </label>
          {academicOpportunityKinds.some((kind) => kind === form.kind) && (
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs text-gray-400">
                Application deadline (optional)
                <input
                  type="date"
                  min={new Date().toISOString().slice(0, 10)}
                  value={form.deadline}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, deadline: event.target.value }))
                  }
                  className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
                />
              </label>
              <label className="block text-xs text-gray-400">
                Available seats (optional)
                <input
                  type="number"
                  min="1"
                  max="100000"
                  step="1"
                  value={form.seats}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, seats: event.target.value }))
                  }
                  className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
                  placeholder="As reported by your organization"
                />
              </label>
              <p className="text-[11px] text-gray-500 sm:col-span-2">
                Seats are informational and will not decrease because Academicians are browsing only.
              </p>
            </div>
          )}
          <label className="block text-xs text-gray-400">
            Description
            <textarea
              required
              minLength={20}
              maxLength={10000}
              rows={5}
              value={form.description}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  description: event.target.value,
                }))
              }
              className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            {(
              [
                ["duration", "Duration"],
                ["stipend", isFacultyOpportunity ? "Stipend / funding" : "Stipend / package"],
                ["location", "Location"],
                ["skills", "Required skills (comma separated)"],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="block text-xs text-gray-400">
                {label}
                <input
                  value={form[key]}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      [key]: event.target.value,
                    }))
                  }
                  className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
                  placeholder={key === "skills" ? "React, Node.js, SQL" : ""}
                />
              </label>
            ))}
          </div>
          <button
            disabled={saving}
            className="w-full rounded-xl bg-[#FB923C] py-3 font-bold text-gray-950 hover:bg-[#FDBA74] disabled:opacity-50"
          >
            {saving ? "Publishing..." : "Publish opportunity"}
          </button>
        </form>
      ) : activeView === "My applications" ? (
        <div className="space-y-3">
          {candidateApplications.length === 0 ? (
            <p className="rounded-2xl border border-white/[0.06] bg-[#161B27] p-6 text-sm text-gray-400">
              You haven’t applied to any opportunities yet.
            </p>
          ) : (
            candidateApplications.map((application) => (
              <article
                key={application.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.06] bg-[#161B27] p-5"
              >
                <div>
                  <h3 className="font-semibold text-white">
                    {application.opportunity.title}
                  </h3>
                  <p className="mt-1 text-sm text-gray-500">
                    {application.opportunity.company}
                  </p>
                </div>
                <span className="rounded-full bg-cyan-400/10 px-3 py-1 text-xs font-semibold text-cyan-300">
                  {application.status.replace(/_/g, " ")}
                </span>
              </article>
            ))
          )}
        </div>
      ) : activeView === "Applicants" ? (
        <div className="space-y-3">
          {employerApplications.length === 0 ? (
            <p className="rounded-2xl border border-white/[0.06] bg-[#161B27] p-6 text-sm text-gray-400">
              No applications yet.
            </p>
          ) : (
            employerApplications.map((application) => (
              <article
                key={application.id}
                className="space-y-4 rounded-2xl border border-white/[0.06] bg-[#161B27] p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-white">
                      {application.candidate.name}
                    </h3>
                    <p className="mt-1 text-sm text-gray-400">
                      {application.candidate.email}
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                      {application.candidate.candidateProfile?.university}
                      {application.candidate.candidateProfile?.course
                        ? ` · ${application.candidate.candidateProfile.course}`
                        : ""}
                    </p>
                  </div>
                  <span className="rounded-full bg-orange-400/10 px-3 py-1 text-xs font-semibold text-orange-300">
                    {application.status.replace(/_/g, " ")}
                  </span>
                </div>
                <p className="text-sm text-gray-300">
                  Applied for {application.opportunity.title}
                </p>
                {application.coverLetter && (
                  <p className="whitespace-pre-wrap text-sm text-gray-400">
                    {application.coverLetter}
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      ["UNDER_REVIEW", "Review"],
                      ["SHORTLISTED", "Shortlist"],
                      ["REJECTED", "Reject"],
                      ["ACCEPTED", "Accept"],
                    ] as const
                  ).map(([status, label]) => (
                    <button
                      key={status}
                      disabled={saving || application.status === status}
                      onClick={() =>
                        void updateApplicationStatus(application.id, status)
                      }
                      className="rounded-lg border border-white/[0.08] px-3 py-1.5 text-xs text-gray-300 hover:bg-white/[0.06] disabled:opacity-40"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </article>
            ))
          )}
        </div>
      ) : opportunities.length === 0 ? (
        <p className="rounded-2xl border border-white/[0.06] bg-[#161B27] p-6 text-sm text-gray-400">
          No live opportunities yet. Approved employers can publish the first
          one.
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {opportunities.map((opportunity) => {
            const applied = appliedOpportunityIds.has(opportunity.id);
            return (
              <article
                key={opportunity.id}
                className="flex flex-col rounded-2xl border border-white/[0.06] bg-[#161B27] p-5"
              >
                <div className="mb-4">
                  <p className="text-sm font-semibold text-white">
                    {opportunity.company.name}
                  </p>
                  <h3 className="mt-1 text-base font-bold text-orange-300">
                    {opportunity.title}
                  </h3>
                </div>
                <div className="mb-3 flex flex-wrap gap-2">
                  <span className="rounded-full bg-orange-400/10 px-2.5 py-1 text-xs text-orange-300">
                    {kindLabels[opportunity.kind]}
                  </span>
                  {opportunity.duration && (
                    <span className="text-xs text-gray-500">
                      {opportunity.duration}
                    </span>
                  )}
                  {opportunity.stipend && (
                    <span className="text-xs text-gray-500">
                      {opportunity.stipend}
                    </span>
                  )}
                  {opportunity.deadline && (
                    <span className="text-xs text-gray-500">
                      Deadline: {new Date(`${opportunity.deadline}T00:00:00`).toLocaleDateString()}
                    </span>
                  )}
                  {opportunity.seats !== null && (
                    <span className="text-xs text-gray-500">
                      {opportunity.seats} seats reported
                    </span>
                  )}
                </div>
                <p className="mb-4 line-clamp-4 text-sm leading-relaxed text-gray-400">
                  {opportunity.description}
                </p>
                <div className="mb-5 flex flex-wrap gap-1.5">
                  {opportunity.skills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-full border border-white/[0.06] bg-white/[0.04] px-2.5 py-1 text-xs text-gray-400"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
                {isEmployer ? (
                  <p className="mt-auto text-xs text-gray-500">
                    {opportunity.applicationCount} application(s)
                    {opportunity.location ? ` · ${opportunity.location}` : ""}
                  </p>
                ) : (
                  <>
                    <textarea
                      aria-label={`Optional cover letter for ${opportunity.title}`}
                      value={applicationText}
                      onChange={(event) => setApplicationText(event.target.value)}
                      maxLength={5000}
                      rows={2}
                      placeholder="Optional cover letter"
                      className="mb-3 w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-xs text-white placeholder:text-gray-600"
                    />
                    <button
                      disabled={saving || applied}
                      onClick={() => void applyToOpportunity(opportunity.id)}
                      className="mt-auto w-full rounded-xl bg-white/[0.06] py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#FB923C] hover:text-gray-950 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {applied ? "Applied" : saving ? "Submitting..." : "Apply now"}
                    </button>
                  </>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
