import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../api";

type AcademicCourse = {
  id: string;
  title: string;
  courseCode: string | null;
  skills: string[];
  demandWeightedCoverage: number | null;
  updatedAt: string;
};

type DemandSnapshot = {
  sourceName: string;
  reportingPeriodStart: string;
  reportingPeriodEnd: string;
  importedAt: string;
  skillCount: number;
  stale: boolean;
  skills: { skill: string; demandWeight: number }[];
} | null;

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function normalizeSkill(value: string): string {
  return value.trim().toLowerCase();
}

export default function AcademicLabourIntel() {
  const [courses, setCourses] = useState<AcademicCourse[]>([]);
  const [snapshot, setSnapshot] = useState<DemandSnapshot>(null);
  const [activeTab, setActiveTab] = useState("Demand Signals");
  const [gapSearch, setGapSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setError("");
    try {
      const result = await apiRequest<{
        courses: AcademicCourse[];
        demandSnapshot: DemandSnapshot;
      }>("/academic-courses");
      setCourses(result.courses);
      setSnapshot(result.demandSnapshot);
    } catch (requestError) {
      setError(
        getErrorMessage(requestError, "Could not load labour market data."),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const demandBySkill = new Map(
    (snapshot?.skills ?? []).map((entry) => [
      normalizeSkill(entry.skill),
      entry.demandWeight,
    ]),
  );
  const gapRows = courses.flatMap((course) =>
    course.skills.map((skill) => {
      const weight = demandBySkill.get(normalizeSkill(skill));
      return {
        course: course.courseCode
          ? `${course.title} (${course.courseCode})`
          : course.title,
        skill,
        weight: weight ?? null,
      };
    }),
  );
  const normalizedSearch = gapSearch.trim().toLowerCase();
  const filteredGapRows = gapRows.filter(
    (row) =>
      !normalizedSearch ||
      row.course.toLowerCase().includes(normalizedSearch) ||
      row.skill.toLowerCase().includes(normalizedSearch),
  );
  const unmatchedCourseSkills = Array.from(
    new Set(
      gapRows
        .filter((row) => row.weight === null)
        .map((row) => row.skill),
    ),
  ).sort((left, right) => left.localeCompare(right));
  const maxWeight = snapshot?.skills.reduce(
    (maximum, entry) => Math.max(maximum, entry.demandWeight),
    0,
  ) ?? 0;

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h2 className="text-xl font-bold text-[#4ADE80]">
            Labour Market Intelligence
          </h2>
          <p className="mt-0.5 text-sm text-gray-500">
            Derived from your saved course mappings and latest demand snapshot.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {["Demand Signals", "Skill Gap Map"].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium ${
                activeTab === tab
                  ? "border-[#4ADE80]/30 bg-[#4ADE80]/10 text-[#4ADE80]"
                  : "border-transparent text-gray-500"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </header>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300"
        >
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-sm text-gray-400">Loading labour market data...</p>
      ) : (
        <>
          {activeTab === "Demand Signals" && (
            <div className="space-y-5">
              {snapshot ? (
                <section className="rounded-2xl border border-white/[0.06] bg-[#161B27] p-5">
                  <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                    <div>
                      <h3 className="font-semibold text-white">
                        Imported demand signals
                      </h3>
                      <p className="mt-1 text-xs text-gray-500">
                        {snapshot.sourceName} ·{" "}
                        {snapshot.reportingPeriodStart.slice(0, 10)} to{" "}
                        {snapshot.reportingPeriodEnd.slice(0, 10)}
                      </p>
                    </div>
                    {snapshot.stale && (
                      <span className="w-fit rounded-full border border-amber-400/20 bg-amber-400/10 px-2.5 py-1 text-xs text-amber-200">
                        Older than 12 months
                      </span>
                    )}
                  </div>

                  {snapshot.skills.length === 0 ? (
                    <p className="text-sm text-gray-400">
                      The latest snapshot contains no skill demand values.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {snapshot.skills.map((entry, index) => {
                        const barWidth =
                          maxWeight > 0
                            ? (entry.demandWeight / maxWeight) * 100
                            : 0;
                        return (
                          <div
                            key={entry.skill}
                            className="flex items-center gap-3"
                          >
                            <span className="w-5 text-right font-mono text-xs text-gray-600">
                              {index + 1}
                            </span>
                            <div className="flex-1">
                              <div className="mb-1 flex items-center justify-between">
                                <span className="text-xs font-medium text-gray-200">
                                  {entry.skill}
                                </span>
                                <span className="font-mono text-xs text-[#4ADE80]">
                                  {entry.demandWeight.toLocaleString()}
                                </span>
                              </div>
                              <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.05]">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-[#4ADE80] to-[#22D3EE]"
                                  style={{ width: `${barWidth}%` }}
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              ) : (
                <section className="rounded-2xl border border-dashed border-white/[0.1] bg-[#161B27]/60 px-6 py-10 text-center">
                  <p className="text-sm font-semibold text-gray-300">
                    No industry skill-demand snapshot has been imported.
                  </p>
                  <p className="mt-1 text-xs text-gray-500">
                    Import a demand CSV from Curriculum Zone → Course Mapping.
                  </p>
                </section>
              )}

              <section className="rounded-2xl border border-white/[0.06] bg-[#161B27] p-5">
                <h3 className="text-sm font-semibold text-white">
                  Course skills with no imported demand match
                </h3>
                <p className="mt-1 text-xs text-gray-500">
                  This is a current exact-match comparison, not historical
                  decline data.
                </p>
                {unmatchedCourseSkills.length === 0 ? (
                  <p className="mt-3 text-sm text-gray-400">
                    {gapRows.length === 0
                      ? "Add course mappings to compare them with demand."
                      : "All saved course skills match the latest demand snapshot."}
                  </p>
                ) : (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {unmatchedCourseSkills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-full border border-amber-400/20 bg-amber-400/10 px-2.5 py-1 text-xs text-amber-200"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {activeTab === "Skill Gap Map" && (
            <div className="space-y-4">
              <input
                value={gapSearch}
                onChange={(event) => setGapSearch(event.target.value)}
                placeholder="Search by course or skill..."
                className="w-full rounded-xl border border-white/[0.06] bg-[#161B27] px-4 py-2.5 text-sm text-gray-300 placeholder-gray-600"
              />

              <div className="overflow-hidden rounded-2xl border border-white/[0.06] bg-[#161B27]">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-white/[0.06]">
                        {["Course", "Mapped skill", "Demand weight", "Status"].map(
                          (heading) => (
                            <th
                              key={heading}
                              className="px-5 py-3 text-left text-[10px] uppercase tracking-widest text-gray-600"
                            >
                              {heading}
                            </th>
                          ),
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {filteredGapRows.length === 0 ? (
                        <tr>
                          <td
                            colSpan={4}
                            className="py-8 text-center text-sm text-gray-500"
                          >
                            {gapRows.length === 0
                              ? "No saved course mappings are available."
                              : "No mappings match this search."}
                          </td>
                        </tr>
                      ) : (
                        filteredGapRows.map((row, index) => (
                          <tr
                            key={`${row.course}-${row.skill}-${index}`}
                            className="border-b border-white/[0.04]"
                          >
                            <td className="px-5 py-3.5 font-medium text-gray-300">
                              {row.course}
                            </td>
                            <td className="px-5 py-3.5 text-gray-400">
                              {row.skill}
                            </td>
                            <td className="px-5 py-3.5 font-mono text-gray-300">
                              {row.weight === null
                                ? "No match"
                                : row.weight.toLocaleString()}
                            </td>
                            <td className="px-5 py-3.5">
                              <span
                                className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                                  row.weight === null
                                    ? "bg-amber-400/10 text-amber-200"
                                    : "bg-emerald-400/10 text-emerald-300"
                                }`}
                              >
                                {row.weight === null
                                  ? "No current match"
                                  : "Demand matched"}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
