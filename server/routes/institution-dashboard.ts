import { Router } from "express";
import { prisma } from "../prisma";
import { requireAuthenticatedUser, requireRoles } from "../auth-middleware";

export const institutionDashboardRouter = Router();
institutionDashboardRouter.use(
  requireAuthenticatedUser,
  requireRoles("INSTITUTION"),
);

institutionDashboardRouter.get("/", async (_req, res) => {
  const user = res.locals.user;
  const now = new Date();
  const [placementReports, openOpportunities, upcomingEvents, mentorProfile] =
    await prisma.$transaction([
      prisma.institutionPlacementReport.findMany({
        where: { institutionOwnerId: user.institutionProfile?.userId },
        orderBy: [{ reportingYear: "desc" }, { department: "asc" }],
      }),
      prisma.opportunity.count({
        where: { status: "OPEN" },
      }),
      prisma.collaborationEvent.count({
        where: {
          OR: [
            {
              cancelledAt: null,
              startsAt: { gte: now },
            },
            { createdById: user.id },
          ],
        },
      }),
      prisma.mentorProfile.findUnique({
        where: { userId: user.id },
        select: { acceptingRequests: true },
      }),
    ]);

  const latestYear = placementReports.reduce(
    (latest, report) => Math.max(latest, report.reportingYear),
    0,
  );
  const latestReports =
    latestYear > 0
      ? placementReports.filter((report) => report.reportingYear === latestYear)
      : [];
  const cohortSize = latestReports.reduce(
    (sum, report) => sum + report.cohortSize,
    0,
  );
  const placedCount = latestReports.reduce(
    (sum, report) => sum + report.placedCount,
    0,
  );

  res.json({
    summary: {
      latestReportingYear: latestYear || null,
      cohortSize,
      placedCount,
      placementRate:
        cohortSize === 0
          ? null
          : Math.round((placedCount / cohortSize) * 10_000) / 100,
      reportCount: placementReports.length,
      openOpportunities,
      upcomingEvents,
      mentorshipStatus: mentorProfile
        ? mentorProfile.acceptingRequests
          ? "Accepting"
          : "Paused"
        : "Not published",
    },
  });
});
