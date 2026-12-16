import { Router } from "express";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../prisma";
import { ApiError } from "../errors";
import { requireAuthenticatedUser, requireRoles } from "../auth-middleware";
import {
  researchInterestDecisionSchema,
  researchInterestSchema,
} from "../research-interest-schema";

function utcToday(): Date {
  return new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
}

const academicInterestInclude = {
  opportunity: {
    select: {
      id: true,
      title: true,
      status: true,
      company: { select: { name: true } },
    },
  },
} as const;

const industryInterestInclude = {
  academician: {
    select: {
      name: true,
      academicianProfile: { select: { department: true } },
    },
  },
  opportunity: {
    select: {
      id: true,
      title: true,
    },
  },
} as const;

export const researchInterestsRouter = Router();
researchInterestsRouter.use(requireAuthenticatedUser);

researchInterestsRouter.get(
  "/mine",
  requireRoles("ACADEMICIAN"),
  async (_req, res) => {
    const interests = await prisma.academicResearchInterest.findMany({
      where: { academicianId: res.locals.user.id },
      include: academicInterestInclude,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });
    res.json({
      interests: interests.map((interest) => ({
        id: interest.id,
        message: interest.message,
        status: interest.status,
        createdAt: interest.createdAt,
        updatedAt: interest.updatedAt,
        opportunity: interest.opportunity,
      })),
    });
  },
);

researchInterestsRouter.get(
  "/inbox",
  requireRoles("INDUSTRY"),
  async (_req, res) => {
    const companyId = res.locals.user.company?.id;
    if (!companyId) {
      throw new ApiError(409, "COMPANY_PROFILE_REQUIRED", "Complete your company profile first.");
    }

    const interests = await prisma.academicResearchInterest.findMany({
      where: {
        opportunity: { is: { companyId, kind: "RESEARCH" } },
      },
      include: industryInterestInclude,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });
    res.json({
      interests: interests.map((interest) => ({
        id: interest.id,
        message: interest.message,
        status: interest.status,
        createdAt: interest.createdAt,
        updatedAt: interest.updatedAt,
        academician: {
          name: interest.academician.name,
          department: interest.academician.academicianProfile?.department ?? null,
        },
        opportunity: interest.opportunity,
      })),
    });
  },
);

researchInterestsRouter.post(
  "/opportunities/:opportunityId",
  requireRoles("ACADEMICIAN"),
  async (req, res) => {
    const opportunityId = z.string().min(1).max(30).parse(req.params.opportunityId);
    const body = researchInterestSchema.parse(req.body);
    const academicianId = res.locals.user.id;

    const opportunity = await prisma.opportunity.findFirst({
      where: {
        id: opportunityId,
        kind: "RESEARCH",
        status: "OPEN",
        OR: [{ deadline: null }, { deadline: { gte: utcToday() } }],
      },
      select: { id: true },
    });
    if (!opportunity) {
      throw new ApiError(
        404,
        "RESEARCH_LISTING_NOT_OPEN",
        "This research listing is not open for new interest requests.",
      );
    }

    try {
      const interest = await prisma.academicResearchInterest.create({
        data: {
          opportunityId,
          academicianId,
          message: body.message,
        },
        select: { id: true, status: true },
      });
      res.status(201).json({ interest });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new ApiError(
          409,
          "RESEARCH_INTEREST_ALREADY_EXISTS",
          "You have already submitted an interest request for this listing.",
        );
      }
      throw error;
    }
  },
);

researchInterestsRouter.delete(
  "/:interestId",
  requireRoles("ACADEMICIAN"),
  async (req, res) => {
    const interestId = z.string().min(1).max(30).parse(req.params.interestId);
    const academicianId = res.locals.user.id;
    const deleted = await prisma.academicResearchInterest.updateMany({
      where: { id: interestId, academicianId, status: "PENDING" },
      data: { status: "WITHDRAWN" },
    });

    if (deleted.count !== 1) {
      const existing = await prisma.academicResearchInterest.findFirst({
        where: { id: interestId, academicianId },
        select: { status: true },
      });
      if (!existing) {
        throw new ApiError(404, "RESEARCH_INTEREST_NOT_FOUND", "Your interest request was not found.");
      }
      throw new ApiError(
        409,
        "RESEARCH_INTEREST_NOT_PENDING",
        "Only pending interest requests can be withdrawn.",
      );
    }
    res.status(204).end();
  },
);

researchInterestsRouter.patch(
  "/:interestId/status",
  requireRoles("INDUSTRY"),
  async (req, res) => {
    const interestId = z.string().min(1).max(30).parse(req.params.interestId);
    const body = researchInterestDecisionSchema.parse(req.body);
    const companyId = res.locals.user.company?.id;
    if (!companyId) {
      throw new ApiError(409, "COMPANY_PROFILE_REQUIRED", "Complete your company profile first.");
    }

    const updated = await prisma.academicResearchInterest.updateMany({
      where: {
        id: interestId,
        status: "PENDING",
        opportunity: { is: { companyId, kind: "RESEARCH" } },
      },
      data: { status: body.status },
    });
    if (updated.count !== 1) {
      const existing = await prisma.academicResearchInterest.findFirst({
        where: {
          id: interestId,
          opportunity: { is: { companyId, kind: "RESEARCH" } },
        },
        select: { status: true },
      });
      if (!existing) {
        throw new ApiError(404, "RESEARCH_INTEREST_NOT_FOUND", "Research interest request was not found.");
      }
      throw new ApiError(
        409,
        "RESEARCH_INTEREST_NOT_PENDING",
        "Only pending interest requests can be accepted or declined.",
      );
    }
    res.json({ status: body.status });
  },
);
