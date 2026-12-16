import { Router } from "express";
import type { Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../prisma";
import { ApiError } from "../errors";
import { requireAuthenticatedUser, requireRoles } from "../auth-middleware";

const webUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .url()
  .refine((value) => /^https?:\/\//i.test(value), "Use an http or https URL.")
  .nullable()
  .optional();
const dateSchema = z.iso.date().nullable().optional();

const projectSchema = z
  .object({
    title: z.string().trim().min(2).max(191),
    description: z.string().trim().min(10).max(3000),
    technologies: z.array(z.string().trim().min(1).max(50)).max(20),
    repositoryUrl: webUrlSchema,
    liveUrl: webUrlSchema,
    status: z.enum(["IN_PROGRESS", "COMPLETED"]),
    startedAt: dateSchema,
    completedAt: dateSchema,
  })
  .superRefine((project, context) => {
    if (
      project.startedAt &&
      project.completedAt &&
      project.completedAt < project.startedAt
    ) {
      context.addIssue({
        code: "custom",
        path: ["completedAt"],
        message: "Completion date cannot be before the start date.",
      });
    }
  });

const certificationSchema = z
  .object({
    title: z.string().trim().min(2).max(191),
    issuer: z.string().trim().min(2).max(191),
    credentialId: z.string().trim().max(100).nullable().optional(),
    credentialUrl: webUrlSchema,
    issuedAt: dateSchema,
    expiresAt: dateSchema,
  })
  .superRefine((certification, context) => {
    if (
      certification.issuedAt &&
      certification.expiresAt &&
      certification.expiresAt < certification.issuedAt
    ) {
      context.addIssue({
        code: "custom",
        path: ["expiresAt"],
        message: "Expiry date cannot be before the issue date.",
      });
    }
  });

const portfolioLinkSchema = z.object({
  label: z.string().trim().min(2).max(80),
  url: z.string().trim().max(2048).url().refine(
    (value) => /^https?:\/\//i.test(value),
    "Use an http or https URL.",
  ),
});

function toDatabaseDate(value: string | null | undefined): Date | null {
  return value ? new Date(`${value}T00:00:00.000Z`) : null;
}

function toDateString(value: Date | null): string | null {
  return value ? value.toISOString().slice(0, 10) : null;
}

function parseTechnologies(value: string): string[] {
  let technologies: unknown;
  try {
    technologies = JSON.parse(value);
  } catch (error) {
    throw new Error("Saved project technologies could not be read.", {
      cause: error,
    });
  }
  if (
    !Array.isArray(technologies) ||
    !technologies.every((technology) => typeof technology === "string")
  ) {
    throw new Error("Saved project technologies have an invalid format.");
  }
  return technologies;
}

function toPublicProject(project: {
  id: string;
  title: string;
  description: string;
  technologies: string;
  repositoryUrl: string | null;
  liveUrl: string | null;
  status: "IN_PROGRESS" | "COMPLETED";
  startedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: project.id,
    title: project.title,
    description: project.description,
    technologies: parseTechnologies(project.technologies),
    repositoryUrl: project.repositoryUrl,
    liveUrl: project.liveUrl,
    status: project.status,
    startedAt: toDateString(project.startedAt),
    completedAt: toDateString(project.completedAt),
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
  };
}

function portfolioId(value: unknown): string {
  return z.string().min(1).max(30).parse(value);
}

export const portfolioRouter = Router();
portfolioRouter.use(requireAuthenticatedUser, requireRoles("CANDIDATE"));

portfolioRouter.get("/", async (_req: Request, res: Response) => {
  const candidateId = res.locals.user.id;
  const [projects, certifications, links] = await Promise.all([
    prisma.candidateProject.findMany({
      where: { candidateId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.candidateCertification.findMany({
      where: { candidateId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.portfolioLink.findMany({
      where: { candidateId },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  res.json({
    projects: projects.map(toPublicProject),
    certifications: certifications.map((certification) => ({
      ...certification,
      issuedAt: toDateString(certification.issuedAt),
      expiresAt: toDateString(certification.expiresAt),
    })),
    links,
  });
});

portfolioRouter.post("/projects", async (req: Request, res: Response) => {
  const body = projectSchema.parse(req.body);
  const candidateId = res.locals.user.id;
  const count = await prisma.candidateProject.count({ where: { candidateId } });
  if (count >= 50) {
    throw new ApiError(
      409,
      "PROJECT_LIMIT_REACHED",
      "You can save up to 50 projects in your portfolio.",
    );
  }

  const project = await prisma.candidateProject.create({
    data: {
      candidateId,
      title: body.title,
      description: body.description,
      technologies: JSON.stringify([...new Set(body.technologies)]),
      repositoryUrl: body.repositoryUrl || null,
      liveUrl: body.liveUrl || null,
      status: body.status,
      startedAt: toDatabaseDate(body.startedAt),
      completedAt: toDatabaseDate(body.completedAt),
    },
  });
  res.status(201).json({ project: toPublicProject(project) });
});

portfolioRouter.patch(
  "/projects/:projectId",
  async (req: Request, res: Response) => {
    const projectId = portfolioId(req.params.projectId);
    const body = projectSchema.parse(req.body);
    const result = await prisma.candidateProject.updateMany({
      where: { id: projectId, candidateId: res.locals.user.id },
      data: {
        title: body.title,
        description: body.description,
        technologies: JSON.stringify([...new Set(body.technologies)]),
        repositoryUrl: body.repositoryUrl || null,
        liveUrl: body.liveUrl || null,
        status: body.status,
        startedAt: toDatabaseDate(body.startedAt),
        completedAt: toDatabaseDate(body.completedAt),
      },
    });
    if (result.count === 0) {
      throw new ApiError(404, "PROJECT_NOT_FOUND", "Project was not found.");
    }
    const project = await prisma.candidateProject.findFirstOrThrow({
      where: { id: projectId, candidateId: res.locals.user.id },
    });
    res.json({ project: toPublicProject(project) });
  },
);

portfolioRouter.delete(
  "/projects/:projectId",
  async (req: Request, res: Response) => {
    const result = await prisma.candidateProject.deleteMany({
      where: {
        id: portfolioId(req.params.projectId),
        candidateId: res.locals.user.id,
      },
    });
    if (result.count === 0) {
      throw new ApiError(404, "PROJECT_NOT_FOUND", "Project was not found.");
    }
    res.status(204).end();
  },
);

portfolioRouter.post(
  "/certifications",
  async (req: Request, res: Response) => {
    const body = certificationSchema.parse(req.body);
    const candidateId = res.locals.user.id;
    const count = await prisma.candidateCertification.count({
      where: { candidateId },
    });
    if (count >= 50) {
      throw new ApiError(
        409,
        "CERTIFICATION_LIMIT_REACHED",
        "You can save up to 50 certifications in your portfolio.",
      );
    }

    const certification = await prisma.candidateCertification.create({
      data: {
        candidateId,
        title: body.title,
        issuer: body.issuer,
        credentialId: body.credentialId || null,
        credentialUrl: body.credentialUrl || null,
        issuedAt: toDatabaseDate(body.issuedAt),
        expiresAt: toDatabaseDate(body.expiresAt),
      },
    });
    res.status(201).json({
      certification: {
        ...certification,
        issuedAt: toDateString(certification.issuedAt),
        expiresAt: toDateString(certification.expiresAt),
      },
    });
  },
);

portfolioRouter.patch(
  "/certifications/:certificationId",
  async (req: Request, res: Response) => {
    const certificationId = portfolioId(req.params.certificationId);
    const body = certificationSchema.parse(req.body);
    const result = await prisma.candidateCertification.updateMany({
      where: { id: certificationId, candidateId: res.locals.user.id },
      data: {
        title: body.title,
        issuer: body.issuer,
        credentialId: body.credentialId || null,
        credentialUrl: body.credentialUrl || null,
        issuedAt: toDatabaseDate(body.issuedAt),
        expiresAt: toDatabaseDate(body.expiresAt),
      },
    });
    if (result.count === 0) {
      throw new ApiError(
        404,
        "CERTIFICATION_NOT_FOUND",
        "Certification was not found.",
      );
    }
    const certification = await prisma.candidateCertification.findFirstOrThrow({
      where: { id: certificationId, candidateId: res.locals.user.id },
    });
    res.json({
      certification: {
        ...certification,
        issuedAt: toDateString(certification.issuedAt),
        expiresAt: toDateString(certification.expiresAt),
      },
    });
  },
);

portfolioRouter.delete(
  "/certifications/:certificationId",
  async (req: Request, res: Response) => {
    const result = await prisma.candidateCertification.deleteMany({
      where: {
        id: portfolioId(req.params.certificationId),
        candidateId: res.locals.user.id,
      },
    });
    if (result.count === 0) {
      throw new ApiError(
        404,
        "CERTIFICATION_NOT_FOUND",
        "Certification was not found.",
      );
    }
    res.status(204).end();
  },
);

portfolioRouter.post("/links", async (req: Request, res: Response) => {
  const body = portfolioLinkSchema.parse(req.body);
  const candidateId = res.locals.user.id;
  const count = await prisma.portfolioLink.count({ where: { candidateId } });
  if (count >= 20) {
    throw new ApiError(
      409,
      "PORTFOLIO_LINK_LIMIT_REACHED",
      "You can save up to 20 links in your portfolio.",
    );
  }

  const link = await prisma.portfolioLink.create({
    data: { candidateId, label: body.label, url: body.url },
  });
  res.status(201).json({ link });
});

portfolioRouter.patch(
  "/links/:linkId",
  async (req: Request, res: Response) => {
    const linkId = portfolioId(req.params.linkId);
    const body = portfolioLinkSchema.parse(req.body);
    const result = await prisma.portfolioLink.updateMany({
      where: { id: linkId, candidateId: res.locals.user.id },
      data: { label: body.label, url: body.url },
    });
    if (result.count === 0) {
      throw new ApiError(404, "PORTFOLIO_LINK_NOT_FOUND", "Portfolio link was not found.");
    }
    const link = await prisma.portfolioLink.findFirstOrThrow({
      where: { id: linkId, candidateId: res.locals.user.id },
    });
    res.json({ link });
  },
);

portfolioRouter.delete(
  "/links/:linkId",
  async (req: Request, res: Response) => {
    const result = await prisma.portfolioLink.deleteMany({
      where: {
        id: portfolioId(req.params.linkId),
        candidateId: res.locals.user.id,
      },
    });
    if (result.count === 0) {
      throw new ApiError(404, "PORTFOLIO_LINK_NOT_FOUND", "Portfolio link was not found.");
    }
    res.status(204).end();
  },
);
