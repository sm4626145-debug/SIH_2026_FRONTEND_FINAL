import { Router } from "express";
import { z } from "zod";
import { prisma } from "../prisma";
import { ApiError } from "../errors";
import { requireAuthenticatedUser, requireRoles } from "../auth-middleware";
import { academicResearchProjectSchema } from "../academic-research-project-schema";

function toDatabaseDate(value: string | null): Date | null {
  return value ? new Date(`${value}T00:00:00.000Z`) : null;
}

function toDateString(value: Date | null): string | null {
  return value ? value.toISOString().slice(0, 10) : null;
}

function toProjectResponse(project: {
  id: string;
  title: string;
  funder: string | null;
  fundingAmount: { toNumber(): number } | null;
  status: "ACTIVE" | "ON_HOLD" | "COMPLETED";
  progress: number;
  startsAt: Date | null;
  endsAt: Date | null;
  teamSize: number | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: project.id,
    title: project.title,
    funder: project.funder,
    fundingAmount: project.fundingAmount?.toNumber() ?? null,
    status: project.status,
    progress: project.progress,
    startsAt: toDateString(project.startsAt),
    endsAt: toDateString(project.endsAt),
    teamSize: project.teamSize,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
  };
}

export const academicResearchProjectsRouter = Router();
academicResearchProjectsRouter.use(
  requireAuthenticatedUser,
  requireRoles("ACADEMICIAN"),
);

academicResearchProjectsRouter.get("/", async (_req, res) => {
  const projects = await prisma.academicResearchProject.findMany({
    where: { ownerId: res.locals.user.id },
    orderBy: [{ updatedAt: "desc" }, { title: "asc" }],
  });
  res.json({ projects: projects.map(toProjectResponse) });
});

academicResearchProjectsRouter.post("/", async (req, res) => {
  const body = academicResearchProjectSchema.parse(req.body);
  const project = await prisma.academicResearchProject.create({
    data: {
      ...body,
      ownerId: res.locals.user.id,
      funder: body.funder || null,
      startsAt: toDatabaseDate(body.startsAt),
      endsAt: toDatabaseDate(body.endsAt),
    },
  });
  res.status(201).json({ project: toProjectResponse(project) });
});

academicResearchProjectsRouter.put("/:projectId", async (req, res) => {
  const projectId = z.string().min(1).max(30).parse(req.params.projectId);
  const body = academicResearchProjectSchema.parse(req.body);
  const ownerId = res.locals.user.id;

  const updated = await prisma.academicResearchProject.updateMany({
    where: { id: projectId, ownerId },
    data: {
      ...body,
      funder: body.funder || null,
      startsAt: toDatabaseDate(body.startsAt),
      endsAt: toDatabaseDate(body.endsAt),
    },
  });
  if (updated.count !== 1) {
    throw new ApiError(404, "RESEARCH_PROJECT_NOT_FOUND", "Research project was not found.");
  }

  const project = await prisma.academicResearchProject.findFirst({
    where: { id: projectId, ownerId },
  });
  if (!project) {
    throw new Error("Updated research project could not be loaded.");
  }
  res.json({ project: toProjectResponse(project) });
});

academicResearchProjectsRouter.delete("/:projectId", async (req, res) => {
  const projectId = z.string().min(1).max(30).parse(req.params.projectId);
  const deleted = await prisma.academicResearchProject.deleteMany({
    where: { id: projectId, ownerId: res.locals.user.id },
  });
  if (deleted.count !== 1) {
    throw new ApiError(404, "RESEARCH_PROJECT_NOT_FOUND", "Research project was not found.");
  }
  res.status(204).end();
});
