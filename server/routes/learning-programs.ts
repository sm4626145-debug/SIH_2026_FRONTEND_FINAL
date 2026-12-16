import { Router } from "express";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../prisma";
import { ApiError } from "../errors";
import { requireAuthenticatedUser, requireRoles } from "../auth-middleware";
import { learningProgramSchema } from "../learning-program-schema";

const programInclude = {
  company: { select: { name: true, sector: true } },
  _count: { select: { enrollments: true } },
} satisfies Prisma.LearningProgramInclude;

type LearningProgramWithCounts = Prisma.LearningProgramGetPayload<{
  include: typeof programInclude;
}>;

function parseSkills(skillsJson: string): string[] {
  let skills: unknown;
  try {
    skills = JSON.parse(skillsJson);
  } catch (error) {
    throw new Error("Saved learning program skills could not be read.", {
      cause: error,
    });
  }
  if (!Array.isArray(skills) || !skills.every((skill) => typeof skill === "string")) {
    throw new Error("Saved learning program skills have an invalid format.");
  }
  return skills;
}

function toPublicProgram(
  program: LearningProgramWithCounts,
  isEnrolled: boolean,
) {
  return {
    id: program.id,
    title: program.title,
    type: program.type,
    description: program.description,
    duration: program.duration,
    seats: program.seats,
    enrolledCount: program._count.enrollments,
    skills: parseSkills(program.skills),
    status: program.status,
    company: program.company,
    isEnrolled,
    createdAt: program.createdAt,
  };
}

export const learningProgramsRouter = Router();
learningProgramsRouter.use(requireAuthenticatedUser);

learningProgramsRouter.get(
  "/",
  requireRoles("INDUSTRY", "ACADEMICIAN"),
  async (_req, res) => {
    const user = res.locals.user;

    if (user.role === "INDUSTRY") {
      const companyId = user.company?.id;
      if (!companyId) {
        throw new ApiError(409, "COMPANY_PROFILE_REQUIRED", "Complete your company profile first.");
      }
      const programs = await prisma.learningProgram.findMany({
        where: { companyId },
        include: programInclude,
        orderBy: [{ createdAt: "desc" }, { title: "asc" }],
      });
      res.json({
        programs: programs.map((program) => toPublicProgram(program, false)),
      });
      return;
    }

    const programs = await prisma.learningProgram.findMany({
      where: {
        OR: [
          { status: "OPEN" },
          { enrollments: { some: { academicianId: user.id } } },
        ],
      },
      include: {
        ...programInclude,
        enrollments: {
          where: { academicianId: user.id },
          select: { id: true },
        },
      },
      orderBy: [{ createdAt: "desc" }, { title: "asc" }],
    });
    res.json({
      programs: programs.map((program) =>
        toPublicProgram(program, program.enrollments.length > 0),
      ),
    });
  },
);

learningProgramsRouter.post(
  "/",
  requireRoles("INDUSTRY"),
  async (req, res) => {
    const body = learningProgramSchema.parse(req.body);
    const companyId = res.locals.user.company?.id;
    if (!companyId) {
      throw new ApiError(409, "COMPANY_PROFILE_REQUIRED", "Complete your company profile first.");
    }

    const program = await prisma.learningProgram.create({
      data: {
        companyId,
        title: body.title,
        type: body.type,
        description: body.description,
        duration: body.duration,
        seats: body.seats,
        skills: JSON.stringify(body.skills),
      },
      include: programInclude,
    });
    res.status(201).json({ program: toPublicProgram(program, false) });
  },
);

learningProgramsRouter.patch(
  "/:programId/close",
  requireRoles("INDUSTRY"),
  async (req, res) => {
    const programId = z.string().min(1).max(30).parse(req.params.programId);
    const companyId = res.locals.user.company?.id;
    if (!companyId) {
      throw new ApiError(409, "COMPANY_PROFILE_REQUIRED", "Complete your company profile first.");
    }

    const result = await prisma.learningProgram.updateMany({
      where: { id: programId, companyId, status: "OPEN" },
      data: { status: "CLOSED" },
    });
    if (result.count === 0) {
      const existing = await prisma.learningProgram.findFirst({
        where: { id: programId, companyId },
        select: { id: true },
      });
      if (!existing) {
        throw new ApiError(404, "LEARNING_PROGRAM_NOT_FOUND", "Learning program was not found.");
      }
    }
    res.status(204).end();
  },
);

learningProgramsRouter.post(
  "/:programId/enrollment",
  requireRoles("ACADEMICIAN"),
  async (req, res) => {
    const programId = z.string().min(1).max(30).parse(req.params.programId);
    const academicianId = res.locals.user.id;

    try {
      await prisma.$transaction(async (transaction) => {
        const program = await transaction.learningProgram.findUnique({
          where: { id: programId },
          select: { id: true, status: true, seats: true },
        });
        if (!program || program.status !== "OPEN") {
          throw new ApiError(404, "LEARNING_PROGRAM_NOT_OPEN", "This learning program is not open.");
        }

        const existing = await transaction.learningProgramEnrollment.findUnique({
          where: {
            programId_academicianId: { programId, academicianId },
          },
          select: { id: true },
        });
        if (existing) {
          throw new ApiError(409, "ALREADY_ENROLLED", "You are already enrolled in this program.");
        }

        const capacity = await transaction.learningProgram.updateMany({
          where: {
            id: programId,
            status: "OPEN",
            enrolledCount: { lt: program.seats },
          },
          data: { enrolledCount: { increment: 1 } },
        });
        if (capacity.count !== 1) {
          const currentProgram = await transaction.learningProgram.findUnique({
            where: { id: programId },
            select: { status: true },
          });
          if (!currentProgram || currentProgram.status !== "OPEN") {
            throw new ApiError(
              404,
              "LEARNING_PROGRAM_NOT_OPEN",
              "This learning program is no longer open.",
            );
          }
          throw new ApiError(409, "PROGRAM_FULL", "This learning program has no seats available.");
        }

        await transaction.learningProgramEnrollment.create({
          data: { programId, academicianId },
        });
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new ApiError(409, "ALREADY_ENROLLED", "You are already enrolled in this program.");
      }
      throw error;
    }
    res.status(201).json({ enrolled: true });
  },
);

learningProgramsRouter.delete(
  "/:programId/enrollment",
  requireRoles("ACADEMICIAN"),
  async (req, res) => {
    const programId = z.string().min(1).max(30).parse(req.params.programId);
    const academicianId = res.locals.user.id;

    await prisma.$transaction(async (transaction) => {
      const deleted = await transaction.learningProgramEnrollment.deleteMany({
        where: { programId, academicianId },
      });
      if (deleted.count !== 1) {
        throw new ApiError(404, "ENROLLMENT_NOT_FOUND", "Your enrollment was not found.");
      }

      const decremented = await transaction.learningProgram.updateMany({
        where: { id: programId, enrolledCount: { gt: 0 } },
        data: { enrolledCount: { decrement: 1 } },
      });
      if (decremented.count !== 1) {
        throw new Error("Learning program enrollment count is inconsistent.");
      }
    });
    res.status(204).end();
  },
);
