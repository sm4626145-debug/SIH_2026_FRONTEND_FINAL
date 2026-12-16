import express, { Router } from "express";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../prisma";
import { ApiError } from "../errors";
import { requireAuthenticatedUser, requireRoles } from "../auth-middleware";
import { parseCsvRows, toCsvRowObject } from "../csv-import";
import { isSkillDemandStale } from "../academic-metrics";

const demandHeaders = [
  "source_name",
  "reporting_period_start",
  "reporting_period_end",
  "skill",
  "demand_weight",
];

const dateSchema = z.iso.date().refine(
  (value) => value <= new Date().toISOString().slice(0, 10),
  "Dates cannot be in the future.",
);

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

export const institutionLabourRouter = Router();
institutionLabourRouter.use(
  requireAuthenticatedUser,
  requireRoles("INSTITUTION"),
);

function publicSnapshot(snapshot: {
  id: string;
  sourceName: string;
  reportingPeriodStart: Date;
  reportingPeriodEnd: Date;
  importedAt: Date;
  skills: { skill: string; demandWeight: Prisma.Decimal }[];
}) {
  return {
    id: snapshot.id,
    sourceName: snapshot.sourceName,
    reportingPeriodStart: snapshot.reportingPeriodStart,
    reportingPeriodEnd: snapshot.reportingPeriodEnd,
    importedAt: snapshot.importedAt,
    stale: isSkillDemandStale(snapshot.reportingPeriodEnd),
    skills: snapshot.skills
      .map((value) => ({
        skill: value.skill,
        demandWeight: value.demandWeight.toNumber(),
      }))
      .sort((left, right) =>
        right.demandWeight - left.demandWeight ||
        left.skill.localeCompare(right.skill),
      ),
  };
}

function institutionOwnerId(res: import("express").Response): string {
  const ownerId = res.locals.user.institutionProfile?.userId;
  if (!ownerId) {
    throw new ApiError(409, "INSTITUTION_PROFILE_REQUIRED", "Complete your institution profile first.");
  }
  return ownerId;
}

institutionLabourRouter.get("/", async (_req, res) => {
  const ownerId = institutionOwnerId(res);
  const snapshot = await prisma.institutionSkillDemandSnapshot.findFirst({
    where: { institutionOwnerId: ownerId },
    include: { skills: true },
    orderBy: [{ importedAt: "desc" }, { id: "desc" }],
  });
  res.json({ snapshot: snapshot ? publicSnapshot(snapshot) : null });
});

institutionLabourRouter.post(
  "/import",
  express.text({ type: "text/csv", limit: "1mb" }),
  async (req, res) => {
    const ownerId = institutionOwnerId(res);
    const csvRows = parseCsvRows(req.body, demandHeaders);
    const rows = csvRows.map((row, index) => {
      const parsed = demandRowSchema.safeParse(
        toCsvRowObject(row, demandHeaders),
      );
      if (!parsed.success) {
        throw new ApiError(
          400,
          "INVALID_DEMAND_ROW",
          `CSV row ${index + 2}: ${parsed.error.issues[0]?.message ?? "Invalid demand data."}`,
        );
      }
      return parsed.data;
    });
    if (rows.length === 0) {
      throw new ApiError(400, "CSV_ROWS_REQUIRED", "Add at least one demand row.");
    }

    const seen = new Set<string>();
    const sourceName = rows[0].source_name;
    if (rows.some((row) => row.source_name !== sourceName)) {
      throw new ApiError(
        400,
        "MIXED_DEMAND_SOURCES",
        "One demand snapshot must use one source_name.",
      );
    }
    for (const row of rows) {
      const normalized = row.skill.trim().toLowerCase();
      if (seen.has(normalized)) {
        throw new ApiError(400, "DUPLICATE_DEMAND_SKILL", "Each skill may appear only once in a snapshot.");
      }
      seen.add(normalized);
    }

    const first = rows[0];
    const snapshot = await prisma.institutionSkillDemandSnapshot.create({
      data: {
        institutionOwnerId: ownerId,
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
    res.status(201).json({ snapshot: publicSnapshot(snapshot) });
  },
);
