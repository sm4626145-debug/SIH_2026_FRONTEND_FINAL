import { Router } from "express";
import { z } from "zod";
import { prisma } from "../prisma";
import { ApiError } from "../errors";
import { requireAuthenticatedUser, requireRoles } from "../auth-middleware";
import { academicRecognitionSchema } from "../academic-recognition-schema";

export const academicRecognitionsRouter = Router();
academicRecognitionsRouter.use(
  requireAuthenticatedUser,
  requireRoles("ACADEMICIAN"),
);

academicRecognitionsRouter.get("/", async (_req, res) => {
  const recognitions = await prisma.academicRecognition.findMany({
    where: { ownerId: res.locals.user.id },
    orderBy: [{ year: "desc" }, { createdAt: "desc" }],
  });
  res.json({ recognitions });
});

academicRecognitionsRouter.post("/", async (req, res) => {
  const body = academicRecognitionSchema.parse(req.body);
  const recognition = await prisma.academicRecognition.create({
    data: {
      ...body,
      ownerId: res.locals.user.id,
    },
  });
  res.status(201).json({ recognition });
});

academicRecognitionsRouter.put("/:recognitionId", async (req, res) => {
  const recognitionId = z.string().min(1).max(30).parse(req.params.recognitionId);
  const body = academicRecognitionSchema.parse(req.body);
  const ownerId = res.locals.user.id;

  const updated = await prisma.academicRecognition.updateMany({
    where: { id: recognitionId, ownerId },
    data: body,
  });
  if (updated.count !== 1) {
    throw new ApiError(404, "RECOGNITION_NOT_FOUND", "Recognition was not found.");
  }

  const recognition = await prisma.academicRecognition.findFirst({
    where: { id: recognitionId, ownerId },
  });
  if (!recognition) {
    throw new Error("Updated recognition could not be loaded.");
  }
  res.json({ recognition });
});

academicRecognitionsRouter.delete("/:recognitionId", async (req, res) => {
  const recognitionId = z.string().min(1).max(30).parse(req.params.recognitionId);
  const deleted = await prisma.academicRecognition.deleteMany({
    where: { id: recognitionId, ownerId: res.locals.user.id },
  });
  if (deleted.count !== 1) {
    throw new ApiError(404, "RECOGNITION_NOT_FOUND", "Recognition was not found.");
  }
  res.status(204).end();
});
