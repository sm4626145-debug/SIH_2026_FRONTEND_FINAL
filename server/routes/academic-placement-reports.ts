import { Router } from "express";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../prisma";
import { ApiError } from "../errors";
import { requireAuthenticatedUser, requireRoles } from "../auth-middleware";
import { academicPlacementReportSchema } from "../academic-placement-schema";

type PlacementReportRow = {
  id: string;
  reportingYear: number;
  department: string;
  cohortSize: number;
  placedCount: number;
  averagePackageLpa: Prisma.Decimal | null;
  highestPackageLpa: Prisma.Decimal | null;
  createdAt: Date;
  updatedAt: Date;
};

function toPublicReport(report: PlacementReportRow) {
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
      report.averagePackageLpa === null
        ? null
        : Number(report.averagePackageLpa.toString()),
    highestPackageLpa:
      report.highestPackageLpa === null
        ? null
        : Number(report.highestPackageLpa.toString()),
    createdAt: report.createdAt,
    updatedAt: report.updatedAt,
  };
}

function isUniqueConstraintError(
  error: unknown,
): error is Prisma.PrismaClientKnownRequestError {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

function duplicateReportError(): ApiError {
  return new ApiError(
    409,
    "PLACEMENT_REPORT_ALREADY_EXISTS",
    "A report for this department and year already exists.",
  );
}

export const academicPlacementReportsRouter = Router();
academicPlacementReportsRouter.use(
  requireAuthenticatedUser,
  requireRoles("ACADEMICIAN"),
);

academicPlacementReportsRouter.get("/", async (_req, res) => {
  const reports = await prisma.academicPlacementReport.findMany({
    where: { ownerId: res.locals.user.id },
    orderBy: [{ reportingYear: "desc" }, { department: "asc" }],
  });
  res.json({ reports: reports.map(toPublicReport) });
});

academicPlacementReportsRouter.post("/", async (req, res) => {
  const body = academicPlacementReportSchema.parse(req.body);
  try {
    const report = await prisma.academicPlacementReport.create({
      data: {
        ...body,
        ownerId: res.locals.user.id,
        averagePackageLpa: body.averagePackageLpa ?? null,
        highestPackageLpa: body.highestPackageLpa ?? null,
      },
    });
    res.status(201).json({ report: toPublicReport(report) });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw duplicateReportError();
    }
    throw error;
  }
});

academicPlacementReportsRouter.put("/:reportId", async (req, res) => {
  const reportId = z.string().min(1).max(30).parse(req.params.reportId);
  const body = academicPlacementReportSchema.parse(req.body);
  const ownerId = res.locals.user.id;

  try {
    const updated = await prisma.academicPlacementReport.updateMany({
      where: { id: reportId, ownerId },
      data: {
        ...body,
        averagePackageLpa: body.averagePackageLpa ?? null,
        highestPackageLpa: body.highestPackageLpa ?? null,
      },
    });
    if (updated.count !== 1) {
      throw new ApiError(404, "PLACEMENT_REPORT_NOT_FOUND", "Placement report was not found.");
    }
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw duplicateReportError();
    }
    throw error;
  }

  const report = await prisma.academicPlacementReport.findFirst({
    where: { id: reportId, ownerId },
  });
  if (!report) {
    throw new Error("Updated placement report could not be loaded.");
  }
  res.json({ report: toPublicReport(report) });
});

academicPlacementReportsRouter.delete("/:reportId", async (req, res) => {
  const reportId = z.string().min(1).max(30).parse(req.params.reportId);
  const deleted = await prisma.academicPlacementReport.deleteMany({
    where: { id: reportId, ownerId: res.locals.user.id },
  });
  if (deleted.count !== 1) {
    throw new ApiError(404, "PLACEMENT_REPORT_NOT_FOUND", "Placement report was not found.");
  }
  res.status(204).end();
});
