import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../api";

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
};

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export default function AcademicTeachingRecord({
  onManageCourses,
}: {
  onManageCourses: () => void;
}) {
  const [courses, setCourses] = useState<AcademicCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadCourses = useCallback(async () => {
    setError("");
    try {
      const result = await apiRequest<{ courses: AcademicCourse[] }>(
        "/academic-courses",
      );
      setCourses(result.courses);
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Could not load your teaching record."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCourses();
  }, [loadCourses]);

  const mappedSkillCount = courses.reduce(
    (total, course) => total + course.skills.length,
    0,
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-sm font-bold text-white">Teaching Record</h3>
          <p className="mt-1 text-xs text-gray-500">
            Courses and skill mappings saved in your Course Mapping workspace.
          </p>
        </div>
        <button
          type="button"
          onClick={onManageCourses}
          className="rounded-xl border border-[#C084FC]/30 px-4 py-2.5 text-sm font-semibold text-[#D8B4FE] hover:bg-[#C084FC]/10"
        >
          Manage courses
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-white/[0.06] bg-[#161B27] p-4">
          <p className="text-xl font-bold text-[#34D399]">{loading ? "…" : courses.length}</p>
          <p className="mt-1 text-xs text-gray-500">Saved courses</p>
        </div>
        <div className="rounded-xl border border-white/[0.06] bg-[#161B27] p-4">
          <p className="text-xl font-bold text-[#34D399]">{loading ? "…" : mappedSkillCount}</p>
          <p className="mt-1 text-xs text-gray-500">Mapped skills</p>
        </div>
      </div>

      {error && (
        <div role="alert" className="flex flex-col gap-3 rounded-xl border border-red-400/20 bg-red-400/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-red-200">{error}</p>
          <button
            type="button"
            onClick={() => void loadCourses()}
            className="self-start text-xs font-semibold text-red-100 underline sm:self-auto"
          >
            Try again
          </button>
        </div>
      )}

      {loading ? (
        <p className="py-8 text-center text-sm text-gray-500">Loading saved courses...</p>
      ) : courses.length === 0 && !error ? (
        <div className="rounded-2xl border border-dashed border-white/[0.1] bg-[#161B27]/60 px-6 py-10 text-center">
          <p className="text-sm font-semibold text-gray-300">No courses saved yet</p>
          <p className="mt-1 text-xs text-gray-500">
            Add your courses in Course Mapping to show them here.
          </p>
          <button
            type="button"
            onClick={onManageCourses}
            className="mt-4 rounded-xl bg-[#C084FC] px-4 py-2.5 text-sm font-bold text-gray-900 hover:bg-[#D8B4FE]"
          >
            Open Course Mapping
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {courses.map((course) => (
            <article
              key={course.id}
              className="space-y-3 rounded-xl border border-white/[0.06] bg-[#161B27] p-4"
            >
              <div>
                <h4 className="text-sm font-semibold text-white">
                  {course.title}
                  {course.courseCode && (
                    <span className="ml-2 text-xs font-normal text-gray-500">
                      ({course.courseCode})
                    </span>
                  )}
                </h4>
              </div>

              {course.skills.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {course.skills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-full border border-[#34D399]/20 bg-[#34D399]/10 px-2.5 py-1 text-xs text-[#6EE7B7]"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              )}

              {course.enrollmentCounts.length > 0 ? (
                <div className="space-y-2 border-t border-white/[0.06] pt-3">
                  <p className="text-xs font-semibold text-gray-400">
                    Aggregate enrollment reports
                  </p>
                  {course.enrollmentCounts.map((count) => (
                    <div
                      key={`${count.term}-${count.reportDate}`}
                      className="flex flex-col gap-1 rounded-lg bg-white/[0.03] px-3 py-2 text-xs sm:flex-row sm:items-center sm:justify-between"
                    >
                      <span className="font-medium text-gray-200">
                        {count.term}: {count.enrolledCount} enrolled
                      </span>
                      <span className="text-gray-500">
                        {count.sourceName} · reported {new Date(count.reportDate).toLocaleDateString()}
                      </span>
                    </div>
                  ))}
                  <p className="text-[11px] text-gray-600">
                    Counts and source labels are user-provided; SkillBridge does not independently verify them.
                  </p>
                </div>
              ) : (
                <p className="border-t border-white/[0.06] pt-3 text-xs text-gray-500">
                  No enrollment report has been added for this course.
                </p>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
