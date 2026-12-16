import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { apiRequest } from "../api";

type LearningProgramType =
  | "CERTIFICATION"
  | "COURSE"
  | "MENTORSHIP"
  | "WORKSHOP";

type LearningProgram = {
  id: string;
  title: string;
  type: LearningProgramType;
  description: string;
  duration: string;
  seats: number;
  enrolledCount: number;
  skills: string[];
  status: "OPEN" | "CLOSED";
  company: { name: string; sector: string | null };
  isEnrolled: boolean;
  createdAt: string;
};

type LearningProgramsProps = {
  role: "ACADEMICIAN" | "INDUSTRY";
};

const initialForm = {
  title: "",
  type: "COURSE" as LearningProgramType,
  description: "",
  duration: "",
  seats: "30",
  skills: "",
};

const typeLabels: Record<LearningProgramType, string> = {
  CERTIFICATION: "Certification",
  COURSE: "Course",
  MENTORSHIP: "Mentorship",
  WORKSHOP: "Workshop",
};

export default function LearningPrograms({ role }: LearningProgramsProps) {
  const [programs, setPrograms] = useState<LearningProgram[]>([]);
  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [workingProgramId, setWorkingProgramId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const isIndustry = role === "INDUSTRY";

  const loadPrograms = useCallback(async () => {
    setError("");
    try {
      const result = await apiRequest<{ programs: LearningProgram[] }>(
        "/learning-programs",
      );
      setPrograms(result.programs);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not load learning programs.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPrograms();
  }, [loadPrograms]);

  async function createProgram(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");

    try {
      await apiRequest("/learning-programs", {
        method: "POST",
        body: JSON.stringify({
          title: form.title,
          type: form.type,
          description: form.description,
          duration: form.duration,
          seats: Number(form.seats),
          skills: form.skills
            .split(",")
            .map((skill) => skill.trim())
            .filter(Boolean),
        }),
      });
      setForm(initialForm);
      setNotice("Learning program published.");
      await loadPrograms();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not publish the learning program.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function closeProgram(programId: string) {
    setWorkingProgramId(programId);
    setError("");
    setNotice("");
    try {
      await apiRequest(`/learning-programs/${encodeURIComponent(programId)}/close`, {
        method: "PATCH",
      });
      setNotice("Learning program closed. Existing enrollments are unchanged.");
      await loadPrograms();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not close the learning program.",
      );
    } finally {
      setWorkingProgramId("");
    }
  }

  async function changeEnrollment(program: LearningProgram) {
    setWorkingProgramId(program.id);
    setError("");
    setNotice("");
    try {
      await apiRequest(
        `/learning-programs/${encodeURIComponent(program.id)}/enrollment`,
        { method: program.isEnrolled ? "DELETE" : "POST" },
      );
      setNotice(
        program.isEnrolled
          ? "Your enrollment has been canceled."
          : "You are enrolled in this learning program.",
      );
      await loadPrograms();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not update your enrollment.",
      );
    } finally {
      setWorkingProgramId("");
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-lg font-bold text-white">
          {isIndustry ? "Manage learning programs" : "Industry learning programs"}
        </h3>
        <p className="mt-1 text-sm text-gray-400">
          {isIndustry
            ? "Publish programs for Academicians and monitor seat totals without seeing enrollee identities."
            : "Browse programs published by Industry and reserve or release your seat."}
        </p>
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

      {isIndustry && (
        <form
          onSubmit={(event) => void createProgram(event)}
          className="grid gap-4 rounded-2xl border border-white/[0.06] bg-[#161B27] p-5 md:grid-cols-2"
        >
          <h4 className="font-semibold text-white md:col-span-2">
            Publish a learning program
          </h4>
          <label className="text-xs text-gray-400">
            Program title
            <input
              required
              minLength={3}
              maxLength={191}
              value={form.title}
              onChange={(event) =>
                setForm((current) => ({ ...current, title: event.target.value }))
              }
              className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
            />
          </label>
          <label className="text-xs text-gray-400">
            Program type
            <select
              value={form.type}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  type: event.target.value as LearningProgramType,
                }))
              }
              className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-[#161B27] px-3 py-2.5 text-sm text-white"
            >
              {Object.entries(typeLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-gray-400">
            Duration
            <input
              required
              maxLength={100}
              value={form.duration}
              onChange={(event) =>
                setForm((current) => ({ ...current, duration: event.target.value }))
              }
              placeholder="e.g. 8 weeks"
              className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
            />
          </label>
          <label className="text-xs text-gray-400">
            Seat capacity
            <input
              required
              type="number"
              min={1}
              max={100000}
              step={1}
              value={form.seats}
              onChange={(event) =>
                setForm((current) => ({ ...current, seats: event.target.value }))
              }
              className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
            />
          </label>
          <label className="text-xs text-gray-400 md:col-span-2">
            Description
            <textarea
              required
              minLength={20}
              maxLength={3000}
              rows={4}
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
          <label className="text-xs text-gray-400 md:col-span-2">
            Skills (comma-separated)
            <input
              required
              maxLength={4000}
              value={form.skills}
              onChange={(event) =>
                setForm((current) => ({ ...current, skills: event.target.value }))
              }
              placeholder="e.g. Azure, Cloud Computing, DevOps"
              className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
            />
          </label>
          <button
            disabled={saving}
            className="w-fit rounded-xl bg-orange-400 px-4 py-2.5 text-sm font-bold text-gray-950 disabled:opacity-50 md:col-span-2"
          >
            {saving ? "Publishing..." : "Publish program"}
          </button>
        </form>
      )}

      {loading ? (
        <p className="text-sm text-gray-400">Loading learning programs...</p>
      ) : programs.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-white/10 bg-[#161B27] p-6 text-sm text-gray-400">
          {isIndustry
            ? "You have not published any learning programs yet."
            : "There are no open learning programs right now."}
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {programs.map((program) => {
            const full = program.enrolledCount >= program.seats;
            const busy = workingProgramId === program.id;
            return (
              <article
                key={program.id}
                className="flex flex-col gap-4 rounded-2xl border border-white/[0.06] bg-[#161B27] p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h4 className="font-semibold text-white">{program.title}</h4>
                    <p className="mt-1 text-xs text-gray-400">
                      {program.company.name} · {program.duration}
                    </p>
                  </div>
                  <span className="rounded-full border border-orange-400/20 bg-orange-400/10 px-2.5 py-1 text-xs text-orange-300">
                    {typeLabels[program.type]}
                  </span>
                </div>

                <p className="whitespace-pre-wrap text-sm leading-relaxed text-gray-300">
                  {program.description}
                </p>

                <div className="flex flex-wrap gap-1.5">
                  {program.skills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-full border border-white/[0.06] bg-white/[0.04] px-2.5 py-1 text-xs text-gray-300"
                    >
                      {skill}
                    </span>
                  ))}
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-xs text-gray-400">
                    <span>{isIndustry ? "Enrolled" : "Seats reserved"}</span>
                    <span>
                      {program.enrolledCount}/{program.seats}
                    </span>
                  </div>
                  <div
                    className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]"
                    role="progressbar"
                    aria-label={`${program.enrolledCount} of ${program.seats} seats filled`}
                    aria-valuemin={0}
                    aria-valuemax={program.seats}
                    aria-valuenow={program.enrolledCount}
                  >
                    <div
                      className="h-full rounded-full bg-orange-400"
                      style={{
                        width: `${Math.min(
                          100,
                          (program.enrolledCount / program.seats) * 100,
                        )}%`,
                      }}
                    />
                  </div>
                </div>

                {isIndustry ? (
                  <div className="mt-auto flex items-center justify-between">
                    <span
                      className={
                        program.status === "OPEN"
                          ? "text-xs text-emerald-300"
                          : "text-xs text-gray-500"
                      }
                    >
                      {program.status === "OPEN" ? "Open" : "Closed"}
                    </span>
                    {program.status === "OPEN" && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void closeProgram(program.id)}
                        className="rounded-lg border border-white/10 px-3 py-2 text-xs text-gray-300 hover:bg-white/[0.06] disabled:opacity-50"
                      >
                        {busy ? "Closing..." : "Close program"}
                      </button>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={
                      busy ||
                      (!program.isEnrolled &&
                        (full || program.status !== "OPEN"))
                    }
                    onClick={() => void changeEnrollment(program)}
                    className="mt-auto w-full rounded-xl bg-white/[0.06] py-2.5 text-sm font-semibold text-white hover:bg-orange-400 hover:text-gray-950 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {busy
                      ? "Updating..."
                      : program.isEnrolled
                        ? "Cancel enrollment"
                        : program.status !== "OPEN"
                          ? "Program closed"
                        : full
                          ? "No seats available"
                          : "Enroll now"}
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
