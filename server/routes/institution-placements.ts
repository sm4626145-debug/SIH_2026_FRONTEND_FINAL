import { Router } from "express";
import type { Response } from "express";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../prisma";
import { ApiError } from "../errors";
import { requireAuthenticatedUser, requireRoles } from "../auth-middleware";
import { academicPlacementReportSchema } from "../academic-placement-schema";

export const institutionPlacementsRouter = Router();
institutionPlacementsRouter.use(
  requireAuthenticatedUser,
  requireRoles("INSTITUTION"),
);

function toPublicReport(report: {
  id: string;
  reportingYear: number;
  department: string;
  cohortSize: number;
  placedCount: number;
  averagePackageLpa: Prisma.Decimal | null;
  highestPackageLpa: Prisma.Decimal | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: report.id,
    reportingYear: report.reportingYear,
    department: report.department,
    cohortSize: report.cohortSize,
    placedCount: report.placedCount,
    placementRate:
      report.cohortSize === 0
        ? null
        : Math.round((report.placedCount / report.cohortSize) * 10_000) / 100,
    averagePackageLpa:
      report.averagePackageLpa?.toString() == null
        ? null
        : Number(report.averagePackageLpa.toString()),
    highestPackageLpa:
      report.highestPackageLpa?.toString() == null
        ? null
        : Number(report.highestPackageLpa.toString()),
    createdAt: report.createdAt,
    updatedAt: report.updatedAt,
  };
}

function requireInstitutionProfile(res: Response) {
  const institutionOwnerId = res.locals.user.institutionProfile?.userId;
  if (!institutionOwnerId) {
    throw new ApiError(409, "INSTITUTION_PROFILE_REQUIRED", "Complete your institution profile first.");
  }
  return institutionOwnerId;
}

institutionPlacementsRouter.get("/", async (_req, res) => {
  const institutionOwnerId = requireInstitutionProfile(res);
  const reports = await prisma.institutionPlacementReport.findMany({
    where: { institutionOwnerId },
    orderBy: [{ reportingYear: "desc" }, { department: "asc" }],
  });
  res.json({ reports: reports.map(toPublicReport) });
});

institutionPlacementsRouter.post("/", async (req, res) => {
  const institutionOwnerId = requireInstitutionProfile(res);
  const body = academicPlacementReportSchema.parse(req.body);
  try {
    const report = await prisma.institutionPlacementReport.create({
      data: {
        institutionOwnerId,
        reportingYear: body.reportingYear,
        department: body.department,
        cohortSize: body.cohortSize,
        placedCount: body.placedCount,
        averagePackageLpa: body.averagePackageLpa ?? null,
        highestPackageLpa: body.highestPackageLpa ?? null,
      },
    });
    res.status(201).json({ report: toPublicReport(report) });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ApiError(409, "PLACEMENT_REPORT_ALREADY_EXISTS", "A report for this department and year already exists.");
    }
    throw error;
  }
});

institutionPlacementsRouter.put("/:reportId", async (req, res) => {
  const institutionOwnerId = requireInstitutionProfile(res);
  const reportId = z.string().min(1).max(30).parse(req.params.reportId);
  const body = academicPlacementReportSchema.parse(req.body);
  try {
    const updated = await prisma.institutionPlacementReport.updateMany({
      where: { id: reportId, institutionOwnerId },
      data: {
        reportingYear: body.reportingYear,
        department: body.department,
        cohortSize: body.cohortSize,
        placedCount: body.placedCount,
        averagePackageLpa: body.averagePackageLpa ?? null,
        highestPackageLpa: body.highestPackageLpa ?? null,
      },
    });
    if (updated.count !== 1) {
      throw new ApiError(404, "PLACEMENT_REPORT_NOT_FOUND", "Placement report was not found.");
    }
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ApiError(409, "PLACEMENT_REPORT_ALREADY_EXISTS", "A report for this department and year already exists.");
    }
    throw error;
  }
  const report = await prisma.institutionPlacementReport.findFirst({
    where: { id: reportId, institutionOwnerId },
  });
  if (!report) {
    throw new Error("Updated placement report could not be loaded.");
  }
  res.json({ report: toPublicReport(report) });
});

institutionPlacementsRouter.delete("/:reportId", async (req, res) => {
  const institutionOwnerId = requireInstitutionProfile(res);
  const reportId = z.string().min(1).max(30).parse(req.params.reportId);
  const deleted = await prisma.institutionPlacementReport.deleteMany({
    where: { id: reportId, institutionOwnerId },
  });
  if (deleted.count !== 1) {
    throw new ApiError(404, "PLACEMENT_REPORT_NOT_FOUND", "Placement report was not found.");
  }
  res.status(204).end();
});
