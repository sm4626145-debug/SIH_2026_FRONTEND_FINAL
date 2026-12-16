import { Router } from "express";
import { prisma } from "../prisma";
import { requireAuthenticatedUser, requireRoles } from "../auth-middleware";
import { academicOpportunityKinds } from "../opportunity-access";

function utcToday(): Date {
  return new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
}

export const academicDashboardRouter = Router();
academicDashboardRouter.use(
  requireAuthenticatedUser,
  requireRoles("ACADEMICIAN"),
);

academicDashboardRouter.get("/", async (_req, res) => {
  const academicianId = res.locals.user.id;
  const today = utcToday();
  const [
    courses,
    recognitions,
    learningEnrollments,
    openOpportunities,
  ] = await prisma.$transaction([
    prisma.academicCourse.count({ where: { ownerId: academicianId } }),
    prisma.academicRecognition.count({ where: { ownerId: academicianId } }),
    prisma.learningProgramEnrollment.count({ where: { academicianId } }),
    prisma.opportunity.count({
      where: {
        status: "OPEN",
        kind: {
          in: academicOpportunityKinds.filter((kind) => kind !== "INTERNSHIP"),
        },
        OR: [{ deadline: null }, { deadline: { gte: today } }],
      },
    }),
  ]);

  res.json({
    summary: {
      courses,
      recognitions,
      learningEnrollments,
      openOpportunities,
    },
  });
});
