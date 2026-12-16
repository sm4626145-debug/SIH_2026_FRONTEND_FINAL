import { Router } from "express";
import type { Request, Response } from "express";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "../prisma";
import { ApiError } from "../errors";
import { requireAuthenticatedUser, requireRoles } from "../auth-middleware";
import { opportunitySchema } from "../opportunity-schema";
import {
  canViewOpportunityKind,
  candidateOpportunityKinds,
  visibleOpportunityKindsForRole,
} from "../opportunity-access";

function utcToday(): Date {
  return new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
}

function toDatabaseDate(value: string | null | undefined): Date | null {
  return value ? new Date(`${value}T00:00:00.000Z`) : null;
}

function toDateString(value: Date | null): string | null {
  return value ? value.toISOString().slice(0, 10) : null;
}

const applicationSchema = z.object({
  coverLetter: z.string().trim().max(5000).optional(),
});

const applicationStatusSchema = z.object({
  status: z.enum(["UNDER_REVIEW", "SHORTLISTED", "REJECTED", "ACCEPTED"]),
});

const opportunityInclude = {
  company: { select: { id: true, name: true, sector: true } },
  _count: { select: { applications: true } },
} as const;

function parseSkills(skillsJson: string): string[] {
  const skills: unknown = JSON.parse(skillsJson);
  if (!Array.isArray(skills) || !skills.every((skill) => typeof skill === "string")) {
    throw new Error("Stored opportunity skills are invalid.");
  }
  return skills;
}

function toPublicOpportunity(
  opportunity: Prisma.OpportunityGetPayload<{ include: typeof opportunityInclude }>,
) {
  return {
    id: opportunity.id,
    title: opportunity.title,
    kind: opportunity.kind,
    description: opportunity.description,
    duration: opportunity.duration,
    stipend: opportunity.stipend,
    location: opportunity.location,
    deadline: toDateString(opportunity.deadline),
    seats: opportunity.seats,
    skills: parseSkills(opportunity.skills),
    status: opportunity.status,
    company: opportunity.company,
    applicationCount: opportunity._count.applications,
    createdAt: opportunity.createdAt,
  };
}

export const opportunitiesRouter = Router();
opportunitiesRouter.use(requireAuthenticatedUser);

opportunitiesRouter.get("/", async (_req: Request, res: Response) => {
  const user = res.locals.user;
  const visibleKinds = visibleOpportunityKindsForRole(user.role);
  const where: Prisma.OpportunityWhereInput =
    user.role === "INDUSTRY"
      ? { companyId: user.company?.id }
      : {
          status: "OPEN",
          ...(visibleKinds ? { kind: { in: visibleKinds } } : {}),
          ...(user.role === "ACADEMICIAN"
            ? {
                OR: [{ deadline: null }, { deadline: { gte: utcToday() } }],
              }
            : {}),
        };

  const opportunities = await prisma.opportunity.findMany({
    where,
    include: opportunityInclude,
    orderBy: { createdAt: "desc" },
  });
  res.json({ opportunities: opportunities.map(toPublicOpportunity) });
});

opportunitiesRouter.post(
  "/",
  requireRoles("INDUSTRY"),
  async (req: Request, res: Response) => {
    const body = opportunitySchema.parse(req.body);
    const companyId = res.locals.user.company?.id;
    if (!companyId) {
      throw new ApiError(409, "COMPANY_PROFILE_REQUIRED", "Complete your company profile first.");
    }

    const createdOpportunity = await prisma.opportunity.create({
      data: {
        companyId,
        createdById: res.locals.user.id,
        title: body.title,
        kind: body.kind,
        description: body.description,
        duration: body.duration || null,
        stipend: body.stipend || null,
        location: body.location || null,
        deadline: toDatabaseDate(body.deadline),
        seats: body.seats ?? null,
        skills: JSON.stringify(body.skills),
      },
      include: { company: opportunityInclude.company },
    });
    const opportunity = await prisma.opportunity.findUniqueOrThrow({
      where: { id: createdOpportunity.id },
      include: opportunityInclude,
    });
    res.status(201).json({ opportunity: toPublicOpportunity(opportunity) });
  },
);

opportunitiesRouter.get("/:opportunityId", async (req: Request, res: Response) => {
  const user = res.locals.user;
  const opportunityId = z.string().min(1).max(30).parse(req.params.opportunityId);
  const opportunity = await prisma.opportunity.findUnique({
    where: { id: opportunityId },
    include: opportunityInclude,
  });

  if (!opportunity) {
    throw new ApiError(404, "OPPORTUNITY_NOT_FOUND", "Opportunity was not found.");
  }

  const isOwner =
    user.role === "INDUSTRY" && opportunity.companyId === user.company?.id;
  const kindNotVisible = !canViewOpportunityKind(user.role, opportunity.kind);
  const deadlineExpired =
    user.role === "ACADEMICIAN" &&
    opportunity.deadline !== null &&
    opportunity.deadline < utcToday();

  if (
    (opportunity.status !== "OPEN" && !isOwner) ||
    kindNotVisible ||
    deadlineExpired
  ) {
    throw new ApiError(404, "OPPORTUNITY_NOT_FOUND", "Opportunity was not found.");
  }

  res.json({ opportunity: toPublicOpportunity(opportunity) });
});

opportunitiesRouter.post(
  "/:opportunityId/applications",
  requireRoles("CANDIDATE"),
  async (req: Request, res: Response) => {
    const body = applicationSchema.parse(req.body);
    const opportunityId = z.string().min(1).max(30).parse(req.params.opportunityId);
    const opportunity = await prisma.opportunity.findFirst({
      where: {
        id: opportunityId,
        status: "OPEN",
        kind: { in: candidateOpportunityKinds },
      },
      select: { id: true },
    });
    if (!opportunity) {
      throw new ApiError(404, "OPPORTUNITY_NOT_FOUND", "Opportunity is not open.");
    }

    const application = await prisma.application.create({
      data: {
        candidateId: res.locals.user.id,
        opportunityId: opportunity.id,
        coverLetter: body.coverLetter || null,
      },
      select: {
        id: true,
        status: true,
        createdAt: true,
        opportunityId: true,
      },
    });
    res.status(201).json({ application });
  },
);

export const applicationsRouter = Router();
applicationsRouter.use(requireAuthenticatedUser);

applicationsRouter.get("/mine", async (_req: Request, res: Response) => {
  const user = res.locals.user;
  if (user.role === "CANDIDATE") {
    const applications = await prisma.application.findMany({
      where: { candidateId: user.id },
      include: {
        opportunity: {
          include: { company: { select: { name: true } } },
        },
      },
      orderBy: { createdAt: "desc" },
    });
    res.json({
      applications: applications.map((application) => ({
        id: application.id,
        status: application.status,
        createdAt: application.createdAt,
        opportunity: {
          id: application.opportunity.id,
          title: application.opportunity.title,
          company: application.opportunity.company.name,
        },
      })),
    });
    return;
  }

  if (user.role === "INDUSTRY" && user.company) {
    const applications = await prisma.application.findMany({
      where: { opportunity: { companyId: user.company.id } },
      include: {
        candidate: {
          select: {
            id: true,
            name: true,
            email: true,
            candidateProfile: {
              select: { university: true, course: true, studyYear: true },
            },
          },
        },
        opportunity: { select: { id: true, title: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    res.json({
      applications: applications.map((application) => ({
        id: application.id,
        status: application.status,
        coverLetter: application.coverLetter,
        createdAt: application.createdAt,
        opportunity: application.opportunity,
        candidate: application.candidate,
      })),
    });
    return;
  }

  throw new ApiError(403, "FORBIDDEN", "Applications are not available for this role.");
});

applicationsRouter.patch(
  "/:applicationId/status",
  requireRoles("INDUSTRY"),
  async (req: Request, res: Response) => {
    const body = applicationStatusSchema.parse(req.body);
    const applicationId = z.string().min(1).max(30).parse(req.params.applicationId);
    const companyId = res.locals.user.company?.id;
    if (!companyId) {
      throw new ApiError(404, "COMPANY_NOT_FOUND", "Company profile was not found.");
    }

    const application = await prisma.application.findFirst({
      where: {
        id: applicationId,
        opportunity: { companyId },
      },
      select: { id: true },
    });
    if (!application) {
      throw new ApiError(404, "APPLICATION_NOT_FOUND", "Application was not found.");
    }

    const updated = await prisma.application.update({
      where: { id: application.id },
      data: { status: body.status },
      select: { id: true, status: true, updatedAt: true },
    });
    res.json({ application: updated });
  },
);
