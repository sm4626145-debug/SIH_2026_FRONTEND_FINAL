import express, { Router } from "express";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../prisma";
import { ApiError } from "../errors";
import { requireAuthenticatedUser, requireRoles } from "../auth-middleware";
import { parseCsvRows, toCsvRowObject } from "../csv-import";
import {
  calculateDemandWeightedCoverage,
  isSkillDemandStale,
  normalizeSkillName,
} from "../academic-metrics";

const enrollmentHeaders = [
  "course_code",
  "term",
  "enrolled_count",
  "report_date",
  "source_name",
];
const demandHeaders = [
  "source_name",
  "reporting_period_start",
  "reporting_period_end",
  "skill",
  "demand_weight",
];
const courseSchema = z.object({
  title: z.string().trim().min(2).max(191),
  courseCode: z.string().trim().max(40).optional().transform((value) => value || null),
  skills: z
    .array(z.string().trim().min(1).max(60))
    .min(1)
    .max(30)
    .superRefine((skills, context) => {
      const seen = new Set<string>();
      skills.forEach((skill, index) => {
        const normalized = skill.toLowerCase();
        if (seen.has(normalized)) {
          context.addIssue({
            code: "custom",
            path: [index],
            message: "Each skill may only be added once per course.",
          });
        }
        seen.add(normalized);
      });
    }),
});

const dateSchema = z.iso.date().refine(
  (value) => value <= new Date().toISOString().slice(0, 10),
  "Dates cannot be in the future.",
);

const enrollmentRowSchema = z.object({
  course_code: z.string().trim().min(1).max(40),
  term: z.string().trim().min(1).max(80),
  enrolled_count: z
    .string()
    .regex(/^\d+$/, "Enter a whole-number enrollment count.")
    .transform(Number)
    .pipe(z.number().int().min(0).max(10_000_000)),
  report_date: dateSchema,
  source_name: z.string().trim().min(2).max(191),
});

const demandRowSchema = z
  .object({
    source_name: z.string().trim().min(2).max(191),
    reporting_period_start: dateSchema,
    reporting_period_end: dateSchema,
    skill: z.string().trim().min(1).max(60),
    demand_weight: z
      .string()
      .regex(/^\d+(?:\.\d{1,6})?$/, "Enter a positive number with up to 6 decimals.")
      .transform(Number)
      .pipe(z.number().positive().max(999_999_999_999)),
  })
  .superRefine((row, context) => {
    if (row.reporting_period_end < row.reporting_period_start) {
      context.addIssue({
        code: "custom",
        path: ["reporting_period_end"],
        message: "The reporting period end must be on or after its start.",
      });
    }
  });

const courseInclude = {
  skills: { orderBy: { name: "asc" } },
  enrollmentCounts: { orderBy: [{ reportDate: "desc" }, { term: "asc" }] },
} satisfies Prisma.AcademicCourseInclude;

type CourseWithSkills = Prisma.AcademicCourseGetPayload<{
  include: typeof courseInclude;
}>;

type DemandSnapshot = Prisma.AcademicSkillDemandSnapshotGetPayload<{
  include: { skills: true };
}>;

function isStale(snapshot: DemandSnapshot): boolean {
  return isSkillDemandStale(snapshot.reportingPeriodEnd);
}

function demandWeightedCoverage(
  course: CourseWithSkills,
  snapshot: DemandSnapshot | null,
): number | null {
  if (!snapshot || isStale(snapshot)) {
    return null;
  }
  return calculateDemandWeightedCoverage(
    course.skills.map((skill) => skill.name),
    snapshot.skills.map((value) => ({
      skill: value.skill,
      demandWeight: value.demandWeight.toNumber(),
    })),
  );
}

function toCourseResponse(course: CourseWithSkills, snapshot: DemandSnapshot | null) {
  return {
    id: course.id,
    title: course.title,
    courseCode: course.courseCode,
    skills: course.skills.map((skill) => skill.name),
    enrollmentCounts: course.enrollmentCounts.map((count) => ({
      term: count.term,
      enrolledCount: count.enrolledCount,
      reportDate: count.reportDate,
      sourceName: count.sourceName,
    })),
    demandWeightedCoverage: demandWeightedCoverage(course, snapshot),
    createdAt: course.createdAt,
    updatedAt: course.updatedAt,
  };
}

function toDemandSnapshotResponse(snapshot: DemandSnapshot | null) {
  if (!snapshot) {
    return null;
  }
  return {
    sourceName: snapshot.sourceName,
    reportingPeriodStart: snapshot.reportingPeriodStart,
    reportingPeriodEnd: snapshot.reportingPeriodEnd,
    importedAt: snapshot.importedAt,
    skillCount: snapshot.skills.length,
    skills: snapshot.skills
      .map((value) => ({
        skill: value.skill,
        demandWeight: value.demandWeight.toNumber(),
      }))
      .sort((left, right) =>
        right.demandWeight - left.demandWeight ||
        left.skill.localeCompare(right.skill),
      ),
    stale: isStale(snapshot),
  };
}

export const academicCoursesRouter = Router();
academicCoursesRouter.use(requireAuthenticatedUser, requireRoles("ACADEMICIAN"));

academicCoursesRouter.get("/", async (_req, res) => {
  const ownerId = res.locals.user.id;
  const [courses, snapshot] = await Promise.all([
    prisma.academicCourse.findMany({
      where: { ownerId },
      include: courseInclude,
      orderBy: [{ updatedAt: "desc" }, { title: "asc" }],
    }),
    prisma.academicSkillDemandSnapshot.findFirst({
      where: { ownerId },
      include: { skills: true },
      orderBy: [{ importedAt: "desc" }, { id: "desc" }],
    }),
  ]);
  res.json({
    courses: courses.map((course) => toCourseResponse(course, snapshot)),
    demandSnapshot: toDemandSnapshotResponse(snapshot),
  });
});

academicCoursesRouter.post("/", async (req, res) => {
  const body = courseSchema.parse(req.body);
  const course = await prisma.academicCourse.create({
    data: {
      ownerId: res.locals.user.id,
      title: body.title,
      courseCode: body.courseCode,
      skills: { create: body.skills.map((name) => ({ name })) },
    },
    include: courseInclude,
  });
  res.status(201).json({ course: toCourseResponse(course, null) });
});

academicCoursesRouter.put("/:courseId", async (req, res) => {
  const courseId = z.string().min(1).max(30).parse(req.params.courseId);
  const body = courseSchema.parse(req.body);
  const ownerId = res.locals.user.id;

  const updated = await prisma.$transaction(async (transaction) => {
    const result = await transaction.academicCourse.updateMany({
      where: { id: courseId, ownerId },
      data: { title: body.title, courseCode: body.courseCode },
    });
    if (result.count !== 1) {
      throw new ApiError(404, "COURSE_NOT_FOUND", "Course was not found.");
    }

    await transaction.academicCourseSkill.deleteMany({ where: { courseId } });
    await transaction.academicCourseSkill.createMany({
      data: body.skills.map((name) => ({ courseId, name })),
    });

    const course = await transaction.academicCourse.findFirst({
      where: { id: courseId, ownerId },
      include: courseInclude,
    });
    if (!course) {
      throw new Error("Updated course could not be loaded.");
    }
    return course;
  });

  res.json({ course: toCourseResponse(updated, null) });
});

academicCoursesRouter.delete("/:courseId", async (req, res) => {
  const courseId = z.string().min(1).max(30).parse(req.params.courseId);
  const deleted = await prisma.academicCourse.deleteMany({
    where: { id: courseId, ownerId: res.locals.user.id },
  });
  if (deleted.count !== 1) {
    throw new ApiError(404, "COURSE_NOT_FOUND", "Course was not found.");
  }
  res.status(204).end();
});

academicCoursesRouter.post(
  "/enrollment-counts/import",
  express.text({ type: "text/csv", limit: "1mb" }),
  async (req, res) => {
    const csvRows = parseCsvRows(req.body, enrollmentHeaders);
    const rows = csvRows.map((row, index) => {
      const parsed = enrollmentRowSchema.safeParse(
        toCsvRowObject(row, enrollmentHeaders),
      );
      if (!parsed.success) {
        throw new ApiError(
          400,
          "INVALID_ENROLLMENT_ROW",
          `CSV row ${index + 2}: ${parsed.error.issues[0]?.message ?? "Invalid enrollment data."}`,
        );
      }
      return parsed.data;
    });

    const seen = new Set<string>();
    for (const [index, row] of rows.entries()) {
      const key = `${row.course_code.toLowerCase()}::${row.term.toLowerCase()}`;
      if (seen.has(key)) {
        throw new ApiError(
          400,
          "DUPLICATE_ENROLLMENT_ROW",
          `CSV row ${index + 2}: course code and term may only appear once.`,
        );
      }
      seen.add(key);
    }

    const ownerId = res.locals.user.id;
    const codes = [...new Set(rows.map((row) => row.course_code))];
    const courses = await prisma.academicCourse.findMany({
      where: { ownerId, courseCode: { in: codes } },
      select: { id: true, courseCode: true },
    });
    const coursesByCode = new Map<string, typeof courses>();
    for (const course of courses) {
      const key = course.courseCode?.toLowerCase() ?? "";
      coursesByCode.set(key, [...(coursesByCode.get(key) ?? []), course]);
    }

    const courseIdsByRow = rows.map((row, index) => {
      const matches = coursesByCode.get(row.course_code.toLowerCase()) ?? [];
      if (matches.length === 0) {
        throw new ApiError(
          400,
          "COURSE_CODE_NOT_FOUND",
          `CSV row ${index + 2}: course code "${row.course_code}" was not found in your saved courses.`,
        );
      }
      if (matches.length > 1) {
        throw new ApiError(
          400,
          "COURSE_CODE_AMBIGUOUS",
          `CSV row ${index + 2}: course code "${row.course_code}" matches multiple saved courses; make the code unique first.`,
        );
      }
      return matches[0].id;
    });

    await prisma.$transaction(async (transaction) => {
      for (const [index, row] of rows.entries()) {
        const courseId = courseIdsByRow[index];
        if (!courseId) {
          throw new Error("Enrollment row course mapping is missing.");
        }
        await transaction.academicCourseEnrollmentCount.upsert({
          where: { courseId_term: { courseId, term: row.term } },
          create: {
            courseId,
            term: row.term,
            enrolledCount: row.enrolled_count,
            reportDate: new Date(`${row.report_date}T00:00:00.000Z`),
            sourceName: row.source_name,
          },
          update: {
            enrolledCount: row.enrolled_count,
            reportDate: new Date(`${row.report_date}T00:00:00.000Z`),
            sourceName: row.source_name,
            importedAt: new Date(),
          },
        });
      }
    }, { timeout: 60_000 });

    res.json({ importedCount: rows.length });
  },
);

academicCoursesRouter.post(
  "/skill-demand/import",
  express.text({ type: "text/csv", limit: "1mb" }),
  async (req, res) => {
    const csvRows = parseCsvRows(req.body, demandHeaders);
    const rows = csvRows.map((row, index) => {
      const parsed = demandRowSchema.safeParse(toCsvRowObject(row, demandHeaders));
      if (!parsed.success) {
        throw new ApiError(
          400,
          "INVALID_DEMAND_ROW",
          `CSV row ${index + 2}: ${parsed.error.issues[0]?.message ?? "Invalid demand data."}`,
        );
      }
      return parsed.data;
    });

    const first = rows[0];
    if (!first) {
      throw new ApiError(400, "CSV_ROWS_REQUIRED", "Add at least one demand row.");
    }
    const duplicateSkills = new Set<string>();
    for (const [index, row] of rows.entries()) {
      if (
        row.source_name !== first.source_name ||
        row.reporting_period_start !== first.reporting_period_start ||
        row.reporting_period_end !== first.reporting_period_end
      ) {
        throw new ApiError(
          400,
          "MIXED_DEMAND_SNAPSHOTS",
          `CSV row ${index + 2}: use one source and reporting period per file.`,
        );
      }
      const normalizedSkill = normalizeSkillName(row.skill);
      if (duplicateSkills.has(normalizedSkill)) {
        throw new ApiError(
          400,
          "DUPLICATE_DEMAND_SKILL",
          `CSV row ${index + 2}: each skill may appear only once.`,
        );
      }
      duplicateSkills.add(normalizedSkill);
    }

    const snapshot = await prisma.academicSkillDemandSnapshot.create({
      data: {
        ownerId: res.locals.user.id,
        sourceName: first.source_name,
        reportingPeriodStart: new Date(`${first.reporting_period_start}T00:00:00.000Z`),
        reportingPeriodEnd: new Date(`${first.reporting_period_end}T00:00:00.000Z`),
        skills: {
          create: rows.map((row) => ({
            skill: row.skill,
            demandWeight: row.demand_weight,
          })),
        },
      },
      include: { skills: true },
    });

    res.status(201).json({
      demandSnapshot: toDemandSnapshotResponse(snapshot),
    });
  },
);
