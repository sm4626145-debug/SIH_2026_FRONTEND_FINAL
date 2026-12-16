import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { apiRequest } from "../api";
import enrollmentTemplateUrl from "../../templates/academician-course-enrollment.csv?url";
import demandTemplateUrl from "../../templates/industry-skill-demand.csv?url";

type AcademicCourse = {
  id: string;
  title: string;
  courseCode: string | null;
  skills: string[];
  enrollmentCounts: {
    term: string;
    enrolledCount: number;
    reportDate: string;
    sourceName: string;
  }[];
  demandWeightedCoverage: number | null;
  createdAt: string;
  updatedAt: string;
};

type DemandSnapshot = {
  sourceName: string;
  reportingPeriodStart: string;
  reportingPeriodEnd: string;
  importedAt: string;
  skillCount: number;
  stale: boolean;
} | null;

type CourseForm = {
  title: string;
  courseCode: string;
  skills: string;
};

const emptyForm: CourseForm = { title: "", courseCode: "", skills: "" };

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export default function AcademicCourseMapping() {
  const [courses, setCourses] = useState<AcademicCourse[]>([]);
  const [demandSnapshot, setDemandSnapshot] = useState<DemandSnapshot>(null);
  const [form, setForm] = useState<CourseForm>(emptyForm);
  const [enrollmentFile, setEnrollmentFile] = useState<File | null>(null);
  const [demandFile, setDemandFile] = useState<File | null>(null);
  const [editingCourseId, setEditingCourseId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState<"enrollment" | "demand" | null>(null);
  const [deletingCourseId, setDeletingCourseId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadCourses = useCallback(async () => {
    setError("");
    try {
      const { courses: result, demandSnapshot: snapshot } = await apiRequest<{
        courses: AcademicCourse[];
        demandSnapshot: DemandSnapshot;
      }>("/academic-courses");
      setCourses(result);
      setDemandSnapshot(snapshot);
    } catch (requestError) {
      setError(errorMessage(requestError, "Could not load your courses."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCourses();
  }, [loadCourses]);

  function startNewCourse() {
    setEditingCourseId(null);
    setForm(emptyForm);
    setError("");
    setNotice("");
    setShowForm(true);
  }

  function editCourse(course: AcademicCourse) {
    setEditingCourseId(course.id);
    setForm({
      title: course.title,
      courseCode: course.courseCode ?? "",
      skills: course.skills.join(", "),
    });
    setError("");
    setNotice("");
    setShowForm(true);
  }

  async function saveCourse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    const payload = {
      title: form.title.trim(),
      courseCode: form.courseCode.trim() || null,
      skills: form.skills.split(",").map((skill) => skill.trim()).filter(Boolean),
    };

    try {
      const path = editingCourseId
        ? `/academic-courses/${encodeURIComponent(editingCourseId)}`
        : "/academic-courses";
      await apiRequest(path, {
        method: editingCourseId ? "PUT" : "POST",
        body: JSON.stringify(payload),
      });
      setNotice(editingCourseId ? "Course mapping updated." : "Course mapping saved.");
      setShowForm(false);
      setEditingCourseId(null);
      setForm(emptyForm);
      await loadCourses();
    } catch (requestError) {
      setError(errorMessage(requestError, "Could not save this course."));
    } finally {
      setSaving(false);
    }
  }

  async function importEnrollmentCsv(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    if (!enrollmentFile) {
      setError("Choose an enrollment CSV file first.");
      return;
    }
    if (enrollmentFile.size > 1_000_000) {
      setError("CSV files must be 1 MB or smaller.");
      return;
    }

    setImporting("enrollment");
    setError("");
    setNotice("");
    try {
      const result = await apiRequest<{ importedCount: number }>(
        "/academic-courses/enrollment-counts/import",
        {
          method: "POST",
          headers: { "Content-Type": "text/csv" },
          body: await enrollmentFile.text(),
        },
      );
      setNotice(`${result.importedCount} enrollment count${result.importedCount === 1 ? "" : "s"} imported or updated.`);
      setEnrollmentFile(null);
      formElement.reset();
      await loadCourses();
    } catch (requestError) {
      setError(errorMessage(requestError, "Could not import enrollment counts."));
    } finally {
      setImporting(null);
    }
  }

  async function importDemandCsv(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    if (!demandFile) {
      setError("Choose an industry skill-demand CSV file first.");
      return;
    }
    if (demandFile.size > 1_000_000) {
      setError("CSV files must be 1 MB or smaller.");
      return;
    }

    setImporting("demand");
    setError("");
    setNotice("");
    try {
      const result = await apiRequest<{ demandSnapshot: DemandSnapshot }>(
        "/academic-courses/skill-demand/import",
        {
          method: "POST",
          headers: { "Content-Type": "text/csv" },
          body: await demandFile.text(),
        },
      );
      const snapshot = result.demandSnapshot;
      setNotice(
        snapshot
          ? `Skill-demand data from ${snapshot.sourceName} was imported.`
          : "Skill-demand data was imported.",
      );
      setDemandFile(null);
      formElement.reset();
      await loadCourses();
    } catch (requestError) {
      setError(errorMessage(requestError, "Could not import industry skill-demand data."));
    } finally {
      setImporting(null);
    }
  }

  async function deleteCourse(course: AcademicCourse) {
    if (!window.confirm(`Delete ${course.title} and its skill mappings?`)) {
      return;
    }
    setDeletingCourseId(course.id);
    setError("");
    setNotice("");
    try {
      await apiRequest(`/academic-courses/${encodeURIComponent(course.id)}`, {
        method: "DELETE",
      });
      setNotice("Course mapping deleted.");
      await loadCourses();
    } catch (requestError) {
      setError(errorMessage(requestError, "Could not delete this course."));
    } finally {
      setDeletingCourseId(null);
    }
  }

  const mappedSkillCount = courses.reduce(
    (total, course) => total + course.skills.length,
    0,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#C084FC]" style={{ fontFamily: "Outfit, sans-serif" }}>
            Curriculum Zone · Course Mapping
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Save courses you teach and map the skills each course covers. These records are private to your account.
          </p>
        </div>
        {!showForm && (
          <button
            type="button"
            onClick={startNewCourse}
            className="rounded-xl bg-[#C084FC] px-4 py-2.5 text-sm font-bold text-gray-900 hover:bg-[#D8B4FE]"
          >
            Add course
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-2xl border border-white/[0.06] bg-[#161B27] p-5">
          <p className="text-2xl font-bold text-white">{loading ? "…" : courses.length}</p>
          <p className="text-xs text-gray-500">Courses saved</p>
        </div>
        <div className="rounded-2xl border border-white/[0.06] bg-[#161B27] p-5">
          <p className="text-2xl font-bold text-white">{loading ? "…" : mappedSkillCount}</p>
          <p className="text-xs text-gray-500">Course-to-skill mappings</p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <form
          onSubmit={importEnrollmentCsv}
          className="space-y-3 rounded-2xl border border-white/[0.06] bg-[#161B27] p-5"
        >
          <div>
            <h3 className="font-semibold text-white">Import course enrollment counts</h3>
            <p className="mt-1 text-xs text-gray-500">
              Aggregate counts only; no student names, emails, or IDs are uploaded.
            </p>
            <p className="mt-1 text-xs text-gray-500">
              Course codes must match your saved courses. Reimporting a course and term updates its count.
            </p>
          </div>
          <p className="text-[11px] text-gray-500">
            Headers: course_code, term, enrolled_count, report_date, source_name
          </p>
          <a href={enrollmentTemplateUrl} download="academician-course-enrollment.csv" className="inline-block text-xs text-[#D8B4FE] underline">
            Download enrollment template
          </a>
          <input
            required
            type="file"
            accept=".csv,text/csv"
            onChange={(event) => setEnrollmentFile(event.currentTarget.files?.[0] ?? null)}
            className="block w-full text-xs text-gray-400 file:mr-3 file:rounded-lg file:border-0 file:bg-white/[0.08] file:px-3 file:py-2 file:text-xs file:text-white"
          />
          <button
            type="submit"
            disabled={importing !== null}
            className="rounded-xl bg-[#C084FC] px-4 py-2.5 text-sm font-bold text-gray-900 disabled:opacity-50"
          >
            {importing === "enrollment" ? "Importing…" : "Import enrollment CSV"}
          </button>
        </form>

        <form
          onSubmit={importDemandCsv}
          className="space-y-3 rounded-2xl border border-white/[0.06] bg-[#161B27] p-5"
        >
          <div>
            <h3 className="font-semibold text-white">Import partner skill-demand data</h3>
            <p className="mt-1 text-xs text-gray-500">
              One source and reporting period per file. A new import is used for current coverage.
            </p>
            <p className="mt-1 text-xs text-gray-500">
              Use positive numeric weights; skill names match after trimming and ignoring case.
            </p>
          </div>
          <p className="text-[11px] text-gray-500">
            Headers: source_name, reporting_period_start, reporting_period_end, skill, demand_weight
          </p>
          <a href={demandTemplateUrl} download="industry-skill-demand.csv" className="inline-block text-xs text-[#D8B4FE] underline">
            Download skill-demand template
          </a>
          <input
            required
            type="file"
            accept=".csv,text/csv"
            onChange={(event) => setDemandFile(event.currentTarget.files?.[0] ?? null)}
            className="block w-full text-xs text-gray-400 file:mr-3 file:rounded-lg file:border-0 file:bg-white/[0.08] file:px-3 file:py-2 file:text-xs file:text-white"
          />
          <button
            type="submit"
            disabled={importing !== null}
            className="rounded-xl bg-[#C084FC] px-4 py-2.5 text-sm font-bold text-gray-900 disabled:opacity-50"
          >
            {importing === "demand" ? "Importing…" : "Import skill-demand CSV"}
          </button>
        </form>
      </div>

      <div className="rounded-xl border border-[#C084FC]/15 bg-[#C084FC]/[0.05] px-4 py-3 text-xs text-gray-400">
        {demandSnapshot ? (
          <p>
            Partner data: <span className="font-semibold text-gray-200">{demandSnapshot.sourceName}</span>
            {" · "}
            {new Date(demandSnapshot.reportingPeriodStart).toLocaleDateString()}–{new Date(demandSnapshot.reportingPeriodEnd).toLocaleDateString()}
            {" · "}
            {demandSnapshot.skillCount} skills
            {demandSnapshot.stale && (
              <span className="ml-2 font-semibold text-amber-300">
                Stale (reporting period ended more than 12 months ago); coverage is hidden.
              </span>
            )}
          </p>
        ) : (
          <p>
            Import an industry-partner dataset to calculate demand-weighted skill coverage. Imported source names and reporting dates are shown; the app does not independently verify partner data.
          </p>
        )}
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-red-400/20 bg-red-400/10 px-4 py-3 text-sm text-red-200">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-200">
          {notice}
        </p>
      )}

      {showForm && (
        <form
          onSubmit={saveCourse}
          className="space-y-4 rounded-2xl border border-white/[0.06] bg-[#161B27] p-5"
        >
          <h3 className="font-semibold text-white">
            {editingCourseId ? "Edit course mapping" : "Add a course"}
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-xs text-gray-400">
              Course name
              <input
                required
                minLength={2}
                maxLength={191}
                value={form.title}
                onChange={(event) => setForm({ ...form, title: event.currentTarget.value })}
                className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
                placeholder="e.g. Database Systems"
              />
            </label>
            <label className="text-xs text-gray-400">
              Course code (optional)
              <span className="ml-1 text-gray-600">required for enrollment imports</span>
              <input
                maxLength={40}
                value={form.courseCode}
                onChange={(event) => setForm({ ...form, courseCode: event.currentTarget.value })}
                className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
                placeholder="e.g. CS401"
              />
            </label>
          </div>
          <label className="block text-xs text-gray-400">
            Skills covered (comma-separated)
            <textarea
              required
              rows={3}
              value={form.skills}
              onChange={(event) => setForm({ ...form, skills: event.currentTarget.value })}
              className="mt-1.5 w-full resize-y rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
              placeholder="SQL, Schema Design, Query Optimization"
            />
            <span className="mt-1 block text-gray-600">Add between 1 and 30 distinct skills.</span>
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#C084FC] px-4 py-2.5 text-sm font-bold text-gray-900 disabled:opacity-50"
            >
              {saving ? "Saving…" : editingCourseId ? "Save changes" : "Save course"}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingCourseId(null);
                setForm(emptyForm);
                setError("");
              }}
              className="rounded-xl border border-white/10 px-4 py-2.5 text-sm text-gray-300 hover:bg-white/[0.05]"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="rounded-xl border border-white/[0.06] bg-[#161B27] p-5 text-sm text-gray-400">
          Loading your saved courses…
        </p>
      ) : courses.length === 0 ? (
        <p className="rounded-xl border border-dashed border-white/10 bg-[#161B27] p-6 text-sm text-gray-400">
          No courses saved yet. Add a course and its skills to start your private curriculum map.
        </p>
      ) : (
        <div className="space-y-3">
          {courses.map((course) => (
            <article
              key={course.id}
              className="rounded-2xl border border-white/[0.06] bg-[#161B27] p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-white">
                    {course.title}
                    {course.courseCode && (
                      <span className="ml-2 text-xs font-normal text-gray-500">
                        ({course.courseCode})
                      </span>
                    )}
                  </h3>
                  <p className="mt-1 text-xs text-gray-500">
                    {course.skills.length} mapped {course.skills.length === 1 ? "skill" : "skills"}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => editCourse(course)}
                    className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-gray-300 hover:bg-white/[0.05]"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteCourse(course)}
                    disabled={deletingCourseId === course.id}
                    className="rounded-lg border border-red-400/20 px-3 py-1.5 text-xs text-red-200 hover:bg-red-400/10 disabled:opacity-50"
                  >
                    {deletingCourseId === course.id ? "Deleting…" : "Delete"}
                  </button>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {course.skills.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-full border border-[#C084FC]/20 bg-[#C084FC]/10 px-2.5 py-1 text-xs text-[#D8B4FE]"
                  >
                    {skill}
                  </span>
                ))}
              </div>
              <div className="mt-5 grid gap-3 border-t border-white/[0.06] pt-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold text-gray-300">Enrollment reports</p>
                  {course.enrollmentCounts.length === 0 ? (
                    <p className="mt-1 text-xs text-gray-500">No count imported for this course.</p>
                  ) : (
                    <ul className="mt-2 space-y-1.5">
                      {course.enrollmentCounts.map((count) => (
                        <li key={`${count.term}-${count.reportDate}`} className="text-xs text-gray-400">
                          <span className="font-semibold text-white">{count.enrolledCount}</span>
                          {" enrolled · "}{count.term}
                          <span className="block text-[11px] text-gray-600">
                            {count.sourceName} · reported {new Date(count.reportDate).toLocaleDateString()}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div>
                  <p className="text-xs font-semibold text-gray-300">Demand-weighted skill coverage</p>
                  <p className="mt-1 text-lg font-bold text-[#D8B4FE]">
                    {course.demandWeightedCoverage === null
                      ? "—"
                      : `${course.demandWeightedCoverage.toFixed(1)}%`}
                  </p>
                  <p className="text-[11px] text-gray-600">
                    {demandSnapshot
                      ? demandSnapshot.stale
                        ? "Latest demand data is stale."
                        : `Weighted overlap with ${demandSnapshot.sourceName}.`
                      : "Import partner-demand data to calculate coverage."}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
