import { Router } from "express";
import { z } from "zod";
import { prisma } from "../prisma";
import { ApiError } from "../errors";
import { requireAuthenticatedUser, requireRoles } from "../auth-middleware";
import { academicPublicationSchema } from "../academic-publication-schema";

export const academicPublicationsRouter = Router();
academicPublicationsRouter.use(requireAuthenticatedUser, requireRoles("ACADEMICIAN"));

academicPublicationsRouter.get("/", async (_req, res) => {
  const publications = await prisma.academicPublication.findMany({
    where: { ownerId: res.locals.user.id },
    orderBy: [{ year: "desc" }, { createdAt: "desc" }],
  });
  res.json({ publications });
});

academicPublicationsRouter.post("/", async (req, res) => {
  const body = academicPublicationSchema.parse(req.body);
  const publication = await prisma.academicPublication.create({
    data: {
      ...body,
      ownerId: res.locals.user.id,
    },
  });
  res.status(201).json({ publication });
});

academicPublicationsRouter.put("/:publicationId", async (req, res) => {
  const publicationId = z.string().min(1).max(30).parse(req.params.publicationId);
  const body = academicPublicationSchema.parse(req.body);
  const ownerId = res.locals.user.id;

  const updated = await prisma.academicPublication.updateMany({
    where: { id: publicationId, ownerId },
    data: body,
  });
  if (updated.count !== 1) {
    throw new ApiError(404, "PUBLICATION_NOT_FOUND", "Publication was not found.");
  }

  const publication = await prisma.academicPublication.findFirst({
    where: { id: publicationId, ownerId },
  });
  if (!publication) {
    throw new Error("Updated publication could not be loaded.");
  }
  res.json({ publication });
});

academicPublicationsRouter.delete("/:publicationId", async (req, res) => {
  const publicationId = z.string().min(1).max(30).parse(req.params.publicationId);
  const deleted = await prisma.academicPublication.deleteMany({
    where: { id: publicationId, ownerId: res.locals.user.id },
  });
  if (deleted.count !== 1) {
    throw new ApiError(404, "PUBLICATION_NOT_FOUND", "Publication was not found.");
  }
  res.status(204).end();
});
