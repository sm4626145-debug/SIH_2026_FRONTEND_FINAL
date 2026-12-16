import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { apiRequest } from "../api";

type Question = {
  id: string;
  domain?: string;
  skill?: string;
  question: string;
  options: string[];
};

type AssessmentGuidance = {
  summary: string;
  strengths: string[];
  focusAreas: {
    skill: string;
    reason: string;
    nextSteps: string[];
  }[];
  careerRoles: {
    title: string;
    rationale: string;
  }[];
  sevenDayPlan: {
    day: number;
    activity: string;
  }[];
};

type AssessmentAnswer = {
  questionId: string;
  domain?: string;
  skill?: string;
  rating?: number;
  ratingLabel?: string;
  selectedOption?: number;
  isCorrect?: boolean;
  explanation?: string;
};

type AssessmentAttempt = {
  id: string;
  type: "SELF_RATING" | "KNOWLEDGE_CHECK";
  targetRole: string;
  score: number;
  maxScore: number;
  answers: AssessmentAnswer[];
  guidance: AssessmentGuidance | null;
  createdAt: string;
};

type AssessmentCatalog = {
  guidanceAvailable: boolean;
  targetRoles: string[];
  selfAssessmentQuestions: Question[];
  knowledgeCheckQuestions: Question[];
  attempts: AssessmentAttempt[];
};

type AssessmentSection = "self" | "quiz" | "history";

function attemptPercentage(attempt: AssessmentAttempt): number {
  return attempt.maxScore > 0
    ? Math.round((attempt.score / attempt.maxScore) * 100)
    : 0;
}

export default function CandidateAssessments({
  initialSection = "self",
}: {
  initialSection?: AssessmentSection;
}) {
  const [catalog, setCatalog] = useState<AssessmentCatalog | null>(null);
  const [section, setSection] = useState<AssessmentSection>(initialSection);
  const [targetRole, setTargetRole] = useState("Full Stack Developer");
  const [selfAnswers, setSelfAnswers] = useState<Record<string, number>>({});
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [attempt, setAttempt] = useState<AssessmentAttempt | null>(null);
  const [consent, setConsent] = useState(false);
  const [guidance, setGuidance] = useState<AssessmentGuidance | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [guidanceLoading, setGuidanceLoading] = useState(false);
  const [error, setError] = useState("");
  const [guidanceError, setGuidanceError] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest<AssessmentCatalog>("/assessments")
      .then((result) => {
        if (active) {
          setCatalog(result);
          if (result.targetRoles.length > 0) setTargetRole(result.targetRoles[0]);
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Could not load assessment questions.",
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

  async function submitAssessment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!catalog) return;

    const isSelfAssessment = section === "self";
    const questions = isSelfAssessment
      ? catalog.selfAssessmentQuestions
      : catalog.knowledgeCheckQuestions;
    const selectedAnswers = isSelfAssessment ? selfAnswers : quizAnswers;
    if (questions.some((question) => selectedAnswers[question.id] === undefined)) {
      setError("Answer every question before submitting.");
      return;
    }

    setSaving(true);
    setError("");
    setGuidanceError("");
    setGuidance(null);
    setConsent(false);
    try {
      const path = isSelfAssessment
        ? "/assessments/self-rating"
        : "/assessments/knowledge-check";
      const body = isSelfAssessment
        ? {
            targetRole,
            answers: questions.map((question) => ({
              questionId: question.id,
              rating: selectedAnswers[question.id],
            })),
          }
        : {
            targetRole,
            answers: questions.map((question) => ({
              questionId: question.id,
              selectedOption: selectedAnswers[question.id],
            })),
          };
      const result = await apiRequest<{ attempt: AssessmentAttempt }>(path, {
        method: "POST",
        body: JSON.stringify(body),
      });
      setAttempt(result.attempt);
      setCatalog((current) =>
        current
          ? {
              ...current,
              attempts: [result.attempt, ...current.attempts].slice(0, 20),
            }
          : current,
      );
      setSection("history");
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not save your assessment.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function requestGuidance(selectedAttempt: AssessmentAttempt | null) {
    if (!selectedAttempt || !consent) return;
    setGuidanceLoading(true);
    setGuidanceError("");
    try {
      const result = await apiRequest<{
        attemptId: string;
        guidance: AssessmentGuidance;
      }>(`/assessments/${encodeURIComponent(selectedAttempt.id)}/guidance`, {
        method: "POST",
        body: JSON.stringify({ consent: true }),
      });
      setGuidance(result.guidance);
      setAttempt({ ...selectedAttempt, guidance: result.guidance });
      setCatalog((current) =>
        current
          ? {
              ...current,
              attempts: current.attempts.map((item) =>
                item.id === result.attemptId
                  ? { ...item, guidance: result.guidance }
                  : item,
              ),
            }
          : current,
      );
    } catch (requestError) {
      setGuidanceError(
        requestError instanceof Error
          ? requestError.message
          : "Could not generate guidance.",
      );
    } finally {
      setGuidanceLoading(false);
    }
  }

  function showAttempt(selectedAttempt: AssessmentAttempt) {
    setAttempt(selectedAttempt);
    setGuidance(selectedAttempt.guidance);
    setConsent(false);
    setGuidanceError("");
    setSection("history");
  }

  if (loading) {
    return <p className="text-sm text-gray-400">Loading your assessments...</p>;
  }
  if (!catalog) {
    return (
      <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
        {error || "Assessment questions are unavailable."}
      </p>
    );
  }

  const questions =
    section === "self"
      ? catalog.selfAssessmentQuestions
      : catalog.knowledgeCheckQuestions;
  const activeAnswers = section === "self" ? selfAnswers : quizAnswers;
  const activeAttempt =
    attempt ??
    (section === "history" && catalog.attempts.length > 0
      ? catalog.attempts[0]
      : null);
  const activeGuidance = guidance ?? activeAttempt?.guidance ?? null;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-[#C084FC]">Skill assessments</h2>
          <p className="mt-1 text-sm text-gray-500">
            Saved results belong to your account. Knowledge checks are scored
            by the server.
          </p>
        </div>
        <label className="text-xs text-gray-400">
          Target role
          <select
            value={targetRole}
            onChange={(event) => setTargetRole(event.target.value)}
            className="mt-1 block min-w-52 rounded-xl border border-white/[0.08] bg-[#161B27] px-3 py-2.5 text-sm text-white"
          >
            {catalog.targetRoles.map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </select>
        </label>
      </header>

      <nav className="flex flex-wrap gap-2" aria-label="Assessment sections">
        {(
          [
            ["self", "Self-assessment"],
            ["quiz", "Knowledge check"],
            ["history", "Saved progress"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => {
              setSection(key);
              setError("");
            }}
            className={`rounded-full border px-4 py-2 text-xs font-semibold ${
              section === key
                ? "border-purple-400/30 bg-purple-400/10 text-purple-200"
                : "border-white/[0.06] text-gray-500 hover:text-gray-300"
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      {error && (
        <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </p>
      )}

      {(section === "self" || section === "quiz") && (
        <form
          onSubmit={(event) => void submitAssessment(event)}
          className="space-y-4"
        >
          <div className="rounded-xl border border-white/[0.06] bg-[#161B27] px-4 py-3 text-xs text-gray-400">
            {section === "self"
              ? "Self-ratings help you reflect on your current confidence. They are not independently verified."
              : "Choose one answer for each question. Correctness is checked and saved by the backend."}
          </div>

          {questions.map((question, index) => (
            <fieldset
              key={question.id}
              className="space-y-3 rounded-2xl border border-white/[0.06] bg-[#161B27] p-5"
            >
              <legend className="sr-only">Question {index + 1}</legend>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-gray-600">
                  QUESTION {index + 1}
                </span>
                <span className="rounded-full bg-purple-400/10 px-2.5 py-1 text-[10px] font-semibold text-purple-200">
                  {question.domain ?? question.skill}
                </span>
              </div>
              <p className="text-sm font-semibold leading-relaxed text-white">
                {question.question}
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {question.options.map((option, optionIndex) => {
                  const selected =
                    activeAnswers[question.id] === optionIndex;
                  return (
                    <label
                      key={option}
                      className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2.5 text-sm transition-colors ${
                        selected
                          ? "border-purple-400/40 bg-purple-400/10 text-white"
                          : "border-white/[0.06] bg-white/[0.02] text-gray-400 hover:border-white/10"
                      }`}
                    >
                      <input
                        type="radio"
                        name={question.id}
                        value={optionIndex}
                        checked={selected}
                        onChange={() => {
                          if (section === "self") {
                            setSelfAnswers((current) => ({
                              ...current,
                              [question.id]: optionIndex,
                            }));
                          } else {
                            setQuizAnswers((current) => ({
                              ...current,
                              [question.id]: optionIndex,
                            }));
                          }
                        }}
                        className="mt-1 accent-purple-400"
                      />
                      <span>{option}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ))}

          <button
            disabled={saving}
            className="rounded-xl bg-[#C084FC] px-5 py-3 text-sm font-bold text-gray-950 hover:bg-purple-300 disabled:opacity-50"
          >
            {saving ? "Saving your result..." : "Submit and save result"}
          </button>
        </form>
      )}

      {section === "history" && (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(280px,0.7fr)]">
          <div className="space-y-4">
            <section className="rounded-2xl border border-white/[0.06] bg-[#161B27] p-5">
              <h3 className="font-semibold text-white">Saved assessment history</h3>
              <p className="mt-1 text-xs text-gray-500">
              Most recent 20 attempts saved to your account.
              </p>
              {catalog.attempts.length === 0 ? (
                <p className="mt-4 rounded-xl border border-dashed border-white/10 p-4 text-sm text-gray-400">
                  No assessments saved yet. Complete a self-assessment or
                  knowledge check to start tracking progress.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {catalog.attempts.map((item) => {
                    const percent = attemptPercentage(item);
                    return (
                      <button
                        key={item.id}
                        onClick={() => showAttempt(item)}
                        className={`w-full rounded-xl border p-4 text-left transition-colors ${
                          activeAttempt?.id === item.id
                            ? "border-purple-400/30 bg-purple-400/[0.06]"
                            : "border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.04]"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-semibold text-white">
                              {item.type === "SELF_RATING"
                                ? "Self-assessment"
                                : "Knowledge check"}
                            </p>
                            <p className="mt-1 text-xs text-gray-500">
                              {item.targetRole} ·{" "}
                              {new Date(item.createdAt).toLocaleString()}
                            </p>
                          </div>
                          <span className="text-sm font-bold text-purple-200">
                            {percent}%
                          </span>
                        </div>
                        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                          <div
                            className="h-full rounded-full bg-purple-400"
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {activeAttempt && (
              <section className="rounded-2xl border border-white/[0.06] bg-[#161B27] p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-white">
                      {activeAttempt.type === "SELF_RATING"
                        ? "Self-reported confidence"
                        : "Knowledge-check result"}
                    </h3>
                    <p className="mt-1 text-xs text-gray-500">
                      {activeAttempt.targetRole} ·{" "}
                      {new Date(activeAttempt.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <p className="text-xl font-bold text-purple-200">
                    {activeAttempt.score}
                    <span className="text-sm text-gray-500">
                      /{activeAttempt.maxScore}
                    </span>
                  </p>
                </div>

                {activeAttempt.type === "KNOWLEDGE_CHECK" && (
                  <div className="mt-4 space-y-2">
                    {activeAttempt.answers.map((answer) => (
                      <div
                        key={answer.questionId}
                        className="flex items-start gap-2 rounded-lg bg-white/[0.03] p-3 text-xs"
                      >
                        <span className={answer.isCorrect ? "text-emerald-300" : "text-amber-300"}>
                          {answer.isCorrect ? "Correct" : "Review"}
                        </span>
                        <span className="text-gray-400">
                          {answer.skill}: {answer.explanation}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>

          <aside className="space-y-4">
            <section className="rounded-2xl border border-white/[0.06] bg-[#161B27] p-5">
              <h3 className="font-semibold text-white">Your score trend</h3>
              <p className="mt-1 text-xs text-gray-500">
                Each bar represents a saved assessment.
              </p>
              {catalog.attempts.length === 0 ? (
                <p className="mt-4 text-sm text-gray-500">
                  Complete an assessment to see your progress.
                </p>
              ) : (
                <div className="mt-5 flex h-36 items-end gap-2">
                  {catalog.attempts
                    .slice(0, 8)
                    .reverse()
                    .map((item) => {
                      const percent = attemptPercentage(item);
                      return (
                        <div
                          key={item.id}
                          className="flex h-full flex-1 flex-col items-center justify-end gap-2"
                          title={`${item.type === "SELF_RATING" ? "Self-assessment" : "Knowledge check"}: ${percent}%`}
                        >
                          <span className="text-[10px] text-gray-500">{percent}%</span>
                          <div
                            className="w-full rounded-t-md bg-purple-400/80"
                            style={{ height: `${percent}%` }}
                          />
                          <span className="text-[9px] text-gray-600">
                            {item.type === "SELF_RATING" ? "Self" : "Quiz"}
                          </span>
                        </div>
                      );
                    })}
                </div>
              )}
            </section>
          </aside>
        </div>
      )}

      {section === "history" && activeAttempt && !activeGuidance && (
        <section className="space-y-4 rounded-2xl border border-purple-400/15 bg-[#161B27] p-5">
          <div>
            <h3 className="font-semibold text-white">Personalized AI guidance</h3>
            <p className="mt-1 text-xs leading-relaxed text-gray-500">
              Gemini can suggest learning priorities and career directions from
              this assessment. Advice is guidance, not a hiring guarantee.
            </p>
          </div>
          {catalog.guidanceAvailable ? (
            <>
              <label className="flex items-start gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-xs leading-relaxed text-gray-400">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(event) => setConsent(event.target.checked)}
                  className="mt-0.5 accent-purple-400"
                />
                <span>
                  I agree to send this assessment’s answers, my saved skills, course,
                  and study year to Google Gemini for guidance. My name, email,
                  Candidate ID, and institution name are excluded. I understand the
                  request is sent without stored interaction history, but Google’s
                  Free-tier terms I accepted may allow prompt content to improve its
                  products.
                </span>
              </label>
              <p aria-live="polite" className="text-xs text-gray-500">
                {consent
                  ? "Consent recorded. You can now request guidance."
                  : "Check the consent box above to enable AI guidance."}
              </p>
              {guidanceError && (
                <p role="alert" className="text-sm text-red-300">{guidanceError}</p>
              )}
              <button
                disabled={!consent || guidanceLoading}
                onClick={() => void requestGuidance(activeAttempt)}
                className="rounded-xl bg-purple-400 px-4 py-2.5 text-sm font-bold text-gray-950 hover:bg-purple-300 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {guidanceLoading
                  ? "Generating guidance..."
                  : consent
                    ? "Generate AI guidance"
                    : "Agree to consent above"}
              </button>
            </>
          ) : (
            <p
              role="status"
              className="rounded-xl border border-amber-400/15 bg-amber-400/[0.04] p-3 text-xs leading-relaxed text-amber-100/80"
            >
              AI guidance is unavailable because the server has no Gemini API
              key configured. Add <code>GEMINI_API_KEY</code> to the local,
              git-ignored <code>.env</code> file and restart the API. Keep the
              key on the server; never put it in frontend code or share it here.
            </p>
          )}
        </section>
      )}

      {section === "history" && activeGuidance && activeAttempt && (
        <section className="space-y-5 rounded-2xl border border-purple-400/15 bg-[#161B27] p-5">
          <div>
            <h3 className="font-semibold text-white">Personalized guidance</h3>
            <p className="mt-2 text-sm leading-relaxed text-gray-300">
              {activeGuidance.summary}
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl bg-white/[0.03] p-4">
              <h4 className="text-sm font-semibold text-emerald-200">Strengths</h4>
              <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-gray-400">
                {activeGuidance.strengths.map((strength) => (
                  <li key={strength}>{strength}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl bg-white/[0.03] p-4">
              <h4 className="text-sm font-semibold text-amber-200">Focus areas</h4>
              <div className="mt-3 space-y-3">
                {activeGuidance.focusAreas.map((area) => (
                  <div key={area.skill}>
                    <p className="text-sm font-semibold text-white">{area.skill}</p>
                    <p className="mt-1 text-xs text-gray-500">{area.reason}</p>
                    <ul className="mt-1 list-inside list-disc text-xs text-gray-400">
                      {area.nextSteps.map((step) => <li key={step}>{step}</li>)}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-white">Career directions to explore</h4>
            <div className="mt-2 grid gap-2 md:grid-cols-3">
              {activeGuidance.careerRoles.map((career) => (
                <div key={career.title} className="rounded-xl bg-white/[0.03] p-3">
                  <p className="text-sm font-semibold text-purple-200">{career.title}</p>
                  <p className="mt-1 text-xs text-gray-500">{career.rationale}</p>
                </div>
              ))}
            </div>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-white">A seven-day learning plan</h4>
            <ol className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {activeGuidance.sevenDayPlan.map((item) => (
                <li key={item.day} className="rounded-xl bg-white/[0.03] p-3">
                  <p className="text-xs font-bold text-purple-200">Day {item.day}</p>
                  <p className="mt-1 text-xs text-gray-400">{item.activity}</p>
                </li>
              ))}
            </ol>
          </div>
          <p className="text-[11px] leading-relaxed text-gray-600">
            AI-generated suggestions can be incomplete or inaccurate. Review
            them critically; they are not a formal assessment or guarantee of
            employment.
          </p>
        </section>
      )}
    </div>
  );
}
