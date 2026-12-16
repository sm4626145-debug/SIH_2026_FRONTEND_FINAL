import { Router } from "express";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { ApplicationStatus } from "@prisma/client";
import { prisma } from "../prisma";
import { ApiError } from "../errors";
import { requireAuthenticatedUser, requireRoles } from "../auth-middleware";

const applicationStatuses = [
  ApplicationStatus.SUBMITTED,
  ApplicationStatus.UNDER_REVIEW,
  ApplicationStatus.SHORTLISTED,
  ApplicationStatus.ACCEPTED,
  ApplicationStatus.REJECTED,
  ApplicationStatus.WITHDRAWN,
] as const;

const applicationStatusLabels: Record<ApplicationStatus, string> = {
  SUBMITTED: "Awaiting review",
  UNDER_REVIEW: "Under review",
  SHORTLISTED: "Shortlisted",
  ACCEPTED: "Accepted",
  REJECTED: "Not selected",
  WITHDRAWN: "Withdrawn",
};

const emptyApplicationCounts: Record<ApplicationStatus, number> = {
  SUBMITTED: 0,
  UNDER_REVIEW: 0,
  SHORTLISTED: 0,
  ACCEPTED: 0,
  REJECTED: 0,
  WITHDRAWN: 0,
};

const candidateSearchQuerySchema = z.object({
  q: z.string().trim().max(191).optional(),
  skill: z.string().trim().max(80).optional(),
  university: z.string().trim().max(191).optional(),
  course: z.string().trim().max(191).optional(),
  studyYear: z.string().trim().max(40).optional(),
  location: z.string().trim().max(191).optional(),
  page: z.coerce.number().int().min(1).max(500).default(1),
});

function parseCandidateSkills(value: string): string[] {
  const parsed: unknown = JSON.parse(value);
  if (!Array.isArray(parsed) || !parsed.every((skill) => typeof skill === "string")) {
    throw new Error("Stored candidate skills are invalid.");
  }
  return parsed;
}

export const industryDashboardRouter = Router();
industryDashboardRouter.use(requireAuthenticatedUser, requireRoles("INDUSTRY"));

industryDashboardRouter.get("/candidates", async (req, res) => {
  const query = candidateSearchQuerySchema.parse(req.query);
  const profileFilters: Prisma.CandidateProfileWhereInput = {
    employerSearchable: true,
    ...(query.skill
      ? { skills: { contains: JSON.stringify(query.skill) } }
      : {}),
    ...(query.university
      ? { university: { contains: query.university } }
      : {}),
    ...(query.course ? { course: { contains: query.course } } : {}),
    ...(query.studyYear
      ? { studyYear: { contains: query.studyYear } }
      : {}),
    ...(query.location ? { location: { contains: query.location } } : {}),
  };
  const where: Prisma.UserWhereInput = {
    role: "CANDIDATE",
    status: "ACTIVE",
    candidateProfile: { is: profileFilters },
    ...(query.q
      ? {
          OR: [
            { name: { contains: query.q } },
            {
              candidateProfile: {
                is: { university: { contains: query.q } },
              },
            },
            {
              candidateProfile: {
                is: { course: { contains: query.q } },
              },
            },
            {
              candidateProfile: {
                is: { skills: { contains: query.q } },
              },
            },
            {
              candidateProfile: {
                is: { bio: { contains: query.q } },
              },
            },
            {
              candidateProfile: {
                is: { location: { contains: query.q } },
              },
            },
          ],
        }
      : {}),
  };
  const pageSize = 20;
  const [total, candidates] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      select: {
        name: true,
        candidateProfile: {
          select: {
            university: true,
            course: true,
            studyYear: true,
            bio: true,
            location: true,
            skills: true,
          },
        },
      },
      orderBy: { name: "asc" },
      skip: (query.page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  res.json({
    candidates: candidates.flatMap((candidate) => {
      if (!candidate.candidateProfile) return [];
      return [{
        name: candidate.name,
        university: candidate.candidateProfile.university,
        course: candidate.candidateProfile.course,
        studyYear: candidate.candidateProfile.studyYear,
        bio: candidate.candidateProfile.bio,
        location: candidate.candidateProfile.location,
        skills: parseCandidateSkills(candidate.candidateProfile.skills),
      }];
    }),
    page: query.page,
    pageSize,
    total,
  });
});

industryDashboardRouter.get("/dashboard", async (_req, res) => {
  const companyId = res.locals.user.company?.id;
  if (!companyId) {
    throw new ApiError(
      409,
      "COMPANY_PROFILE_REQUIRED",
      "Complete your company profile before viewing its dashboard.",
    );
  }

  const [activeOpportunities, groupedApplications, recentApplications] =
    await Promise.all([
      prisma.opportunity.count({
        where: { companyId, status: "OPEN" },
      }),
      prisma.application.groupBy({
        by: ["status"],
        where: { opportunity: { companyId } },
        _count: { _all: true },
      }),
      prisma.application.findMany({
        where: { opportunity: { companyId } },
        orderBy: { createdAt: "desc" },
        take: 5,
        select: {
          id: true,
          status: true,
          createdAt: true,
          candidate: { select: { name: true } },
          opportunity: { select: { title: true } },
        },
      }),
    ]);

  const applicationCounts = { ...emptyApplicationCounts };
  for (const group of groupedApplications) {
    applicationCounts[group.status] = group._count._all;
  }

  const totalApplications = Object.values(applicationCounts).reduce(
    (total, count) => total + count,
    0,
  );

  res.json({
    metrics: {
      activeOpportunities,
      totalApplications,
      awaitingReview: applicationCounts.SUBMITTED,
      shortlisted: applicationCounts.SHORTLISTED,
    },
    applicationsByStatus: applicationStatuses.map((status) => ({
      status,
      label: applicationStatusLabels[status],
      count: applicationCounts[status],
    })),
    recentApplications: recentApplications.map((application) => ({
      id: application.id,
      candidateName: application.candidate.name,
      opportunityTitle: application.opportunity.title,
      status: application.status,
      createdAt: application.createdAt,
    })),
  });
});
