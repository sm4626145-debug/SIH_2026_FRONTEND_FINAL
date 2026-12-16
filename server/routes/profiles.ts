import { Router } from "express";
import type { Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../prisma";
import { ApiError } from "../errors";
import { requireAuthenticatedUser, requireRoles } from "../auth-middleware";
import { toPublicUser } from "../user-dto";

const candidateProfileSchema = z.object({
  candidateId: z.string().trim().min(1).max(100),
  university: z.string().trim().min(2).max(191),
  course: z.string().trim().max(191).nullable().optional(),
  studyYear: z.string().trim().max(40).nullable().optional(),
  bio: z.string().trim().max(5000).nullable().optional(),
  location: z.string().trim().max(191).nullable().optional(),
  skills: z.array(z.string().trim().min(1).max(80)).max(100).optional(),
  employerSearchable: z.boolean().optional(),
});

const companyProfileSchema = z.object({
  companyName: z.string().trim().min(2).max(191),
  sector: z.string().trim().max(100).nullable().optional(),
  designation: z.string().trim().max(100).nullable().optional(),
});

export const profilesRouter = Router();
profilesRouter.use(requireAuthenticatedUser);

profilesRouter.get("/me", (_req: Request, res: Response) => {
  res.json({ user: toPublicUser(res.locals.user) });
});

profilesRouter.patch(
  "/candidate",
  requireRoles("CANDIDATE"),
  async (req: Request, res: Response) => {
    const body = candidateProfileSchema.parse(req.body);
    await prisma.candidateProfile.update({
      where: { userId: res.locals.user.id },
      data: {
        candidateId: body.candidateId,
        university: body.university,
        course: body.course,
        studyYear: body.studyYear,
        bio: body.bio,
        location: body.location,
        skills: body.skills ? JSON.stringify(body.skills) : undefined,
        employerSearchable: body.employerSearchable,
      },
    });

    const user = await prisma.user.findUniqueOrThrow({
      where: { id: res.locals.user.id },
      include: {
        candidateProfile: true,
        company: true,
        academicianProfile: true,
        institutionProfile: true,
      },
    });
    res.json({ user: toPublicUser(user) });
  },
);

profilesRouter.patch(
  "/company",
  requireRoles("INDUSTRY"),
  async (req: Request, res: Response) => {
    const body = companyProfileSchema.parse(req.body);
    const company = await prisma.company.findUnique({
      where: { ownerId: res.locals.user.id },
    });
    if (!company) {
      throw new ApiError(404, "COMPANY_NOT_FOUND", "Company profile was not found.");
    }

    await prisma.company.update({
      where: { id: company.id },
      data: {
        name: body.companyName,
        sector: body.sector,
        contactDesignation: body.designation,
      },
    });

    const user = await prisma.user.findUniqueOrThrow({
      where: { id: res.locals.user.id },
      include: {
        candidateProfile: true,
        company: true,
        academicianProfile: true,
        institutionProfile: true,
      },
    });
    res.json({ user: toPublicUser(user) });
  },
);
