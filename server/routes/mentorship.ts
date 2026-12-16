import { Router } from "express";
import type { Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../prisma";
import { ApiError } from "../errors";
import { requireAuthenticatedUser, requireRoles } from "../auth-middleware";

const webUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .url()
  .refine((value) => /^https?:\/\//i.test(value), "Use an http or https URL.");

const mentorProfileSchema = z.object({
  headline: z.string().trim().min(2).max(191),
  bio: z.string().trim().min(10).max(3000),
  expertise: z
    .array(z.string().trim().min(1).max(60))
    .min(1)
    .max(20)
    .refine(
      (expertise) =>
        new Set(expertise.map((item) => item.toLowerCase())).size === expertise.length,
      "Expertise items must be unique.",
    ),
  acceptingRequests: z.boolean(),
});

const mentorshipRequestSchema = z.object({
  topic: z.string().trim().min(3).max(191),
  message: z.string().trim().min(10).max(2000),
});

const acceptRequestSchema = z.object({
  scheduledAt: z.iso.datetime({ offset: true }).transform((value) => new Date(value)),
  meetingUrl: webUrlSchema,
});

const mentorInclude = {
  user: {
    select: {
      id: true,
      name: true,
      role: true,
      company: { select: { name: true, contactDesignation: true } },
      academicianProfile: {
        select: { department: true, designation: true },
      },
    },
  },
} as const;

const requestInclude = {
  candidate: {
    select: {
      id: true,
      name: true,
      candidateProfile: {
        select: { university: true, course: true, studyYear: true },
      },
    },
  },
  mentorProfile: { include: mentorInclude },
} as const;

type MentorWithRelations = Prisma.MentorProfileGetPayload<{
  include: typeof mentorInclude;
}>;
type RequestWithRelations = Prisma.MentorshipRequestGetPayload<{
  include: typeof requestInclude;
}>;

function parseExpertise(expertiseJson: string): string[] {
  const parsed: unknown = JSON.parse(expertiseJson);
  if (!Array.isArray(parsed) || !parsed.every((item) => typeof item === "string")) {
    throw new Error("Stored mentor expertise is invalid.");
  }
  return parsed;
}

function toPublicMentor(profile: MentorWithRelations) {
  const academicianProfile = profile.user.academicianProfile;
  const company = profile.user.company;
  return {
    id: profile.id,
    name: profile.user.name,
    role: profile.user.role,
    headline: profile.headline,
    bio: profile.bio,
    expertise: parseExpertise(profile.expertise),
    acceptingRequests: profile.acceptingRequests,
    organization: company?.name ?? academicianProfile?.department ?? null,
    designation:
      company?.contactDesignation ?? academicianProfile?.designation ?? null,
  };
}

function toPublicRequest(request: RequestWithRelations) {
  return {
    id: request.id,
    topic: request.topic,
    message: request.message,
    status: request.status,
    scheduledAt: request.scheduledAt,
    meetingUrl: request.status === "ACCEPTED" ? request.meetingUrl : null,
    createdAt: request.createdAt,
    updatedAt: request.updatedAt,
    candidate: {
      name: request.candidate.name,
      university: request.candidate.candidateProfile?.university ?? null,
      course: request.candidate.candidateProfile?.course ?? null,
      studyYear: request.candidate.candidateProfile?.studyYear ?? null,
    },
    mentor: toPublicMentor(request.mentorProfile),
  };
}

function activePairKey(candidateId: string, mentorProfileId: string): string {
  return `${candidateId}:${mentorProfileId}`;
}

export const mentorshipRouter = Router();
mentorshipRouter.use(requireAuthenticatedUser);

mentorshipRouter.get("/", async (_req: Request, res: Response) => {
  const user = res.locals.user;
  if (user.role === "ADMIN") {
    throw new ApiError(403, "FORBIDDEN", "Mentorship is not available for this role.");
  }

  const mentors = await prisma.mentorProfile.findMany({
    where: { acceptingRequests: true },
    include: mentorInclude,
    orderBy: { createdAt: "desc" },
  });

  if (user.role === "CANDIDATE") {
    const requests = await prisma.mentorshipRequest.findMany({
      where: { candidateId: user.id },
      include: requestInclude,
      orderBy: { createdAt: "desc" },
    });
    res.json({
      mentors: mentors.map(toPublicMentor),
      profile: null,
      requests: requests.map(toPublicRequest),
    });
    return;
  }

  if (user.role === "INDUSTRY" || user.role === "ACADEMICIAN") {
    const profile = await prisma.mentorProfile.findUnique({
      where: { userId: user.id },
      include: mentorInclude,
    });
    const requests = profile
      ? await prisma.mentorshipRequest.findMany({
          where: { mentorProfileId: profile.id },
          include: requestInclude,
          orderBy: { createdAt: "desc" },
        })
      : [];
    res.json({
      mentors: mentors.map(toPublicMentor),
      profile: profile ? toPublicMentor(profile) : null,
      requests: requests.map(toPublicRequest),
    });
    return;
  }

  res.json({
    mentors: mentors.map(toPublicMentor),
    profile: null,
    requests: [],
  });
});

mentorshipRouter.put(
  "/profile",
  requireRoles("INDUSTRY", "ACADEMICIAN"),
  async (req: Request, res: Response) => {
    const body = mentorProfileSchema.parse(req.body);
    const profile = await prisma.mentorProfile.upsert({
      where: { userId: res.locals.user.id },
      create: {
        userId: res.locals.user.id,
        headline: body.headline,
        bio: body.bio,
        expertise: JSON.stringify(body.expertise),
        acceptingRequests: body.acceptingRequests,
      },
      update: {
        headline: body.headline,
        bio: body.bio,
        expertise: JSON.stringify(body.expertise),
        acceptingRequests: body.acceptingRequests,
      },
      include: mentorInclude,
    });
    res.json({ profile: toPublicMentor(profile) });
  },
);

mentorshipRouter.post(
  "/mentors/:mentorProfileId/requests",
  requireRoles("CANDIDATE"),
  async (req: Request, res: Response) => {
    const mentorProfileId = z.string().min(1).max(30).parse(req.params.mentorProfileId);
    const body = mentorshipRequestSchema.parse(req.body);
    const candidateId = res.locals.user.id;
    const profile = await prisma.mentorProfile.findFirst({
      where: { id: mentorProfileId, acceptingRequests: true },
      select: { id: true },
    });
    if (!profile) {
      throw new ApiError(404, "MENTOR_NOT_FOUND", "This mentor is not accepting requests.");
    }

    const key = activePairKey(candidateId, profile.id);
    const existing = await prisma.mentorshipRequest.findUnique({
      where: { activePairKey: key },
      select: { id: true },
    });
    if (existing) {
      throw new ApiError(
        409,
        "ACTIVE_REQUEST_EXISTS",
        "You already have a pending request or scheduled session with this mentor.",
      );
    }

    let request: RequestWithRelations;
    try {
      request = await prisma.mentorshipRequest.create({
        data: {
          candidateId,
          mentorProfileId: profile.id,
          topic: body.topic,
          message: body.message,
          activePairKey: key,
        },
        include: requestInclude,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new ApiError(
          409,
          "ACTIVE_REQUEST_EXISTS",
          "You already have a pending request or scheduled session with this mentor.",
        );
      }
      throw error;
    }

    res.status(201).json({ request: toPublicRequest(request) });
  },
);

mentorshipRouter.post(
  "/requests/:requestId/accept",
  requireRoles("INDUSTRY", "ACADEMICIAN"),
  async (req: Request, res: Response) => {
    const requestId = z.string().min(1).max(30).parse(req.params.requestId);
    const body = acceptRequestSchema.parse(req.body);
    if (body.scheduledAt <= new Date()) {
      throw new ApiError(
        400,
        "INVALID_SESSION_TIME",
        "Choose a future session date and time.",
      );
    }
    const userId = res.locals.user.id;
    const result = await prisma.mentorshipRequest.updateMany({
      where: {
        id: requestId,
        status: "PENDING",
        mentorProfile: { userId },
      },
      data: {
        status: "ACCEPTED",
        scheduledAt: body.scheduledAt,
        meetingUrl: body.meetingUrl,
      },
    });
    if (result.count !== 1) {
      const request = await prisma.mentorshipRequest.findFirst({
        where: { id: requestId, mentorProfile: { userId } },
        select: { id: true },
      });
      if (!request) {
        throw new ApiError(404, "REQUEST_NOT_FOUND", "Mentorship request was not found.");
      }
      throw new ApiError(
        409,
        "REQUEST_NOT_PENDING",
        "Only pending requests can be accepted.",
      );
    }

    const request = await prisma.mentorshipRequest.findUnique({
      where: { id: requestId },
      include: requestInclude,
    });
    if (!request) {
      throw new Error("Accepted mentorship request could not be loaded.");
    }
    res.json({ request: toPublicRequest(request) });
  },
);

mentorshipRouter.post(
  "/requests/:requestId/decline",
  requireRoles("INDUSTRY", "ACADEMICIAN"),
  async (req: Request, res: Response) => {
    const requestId = z.string().min(1).max(30).parse(req.params.requestId);
    const userId = res.locals.user.id;
    const result = await prisma.mentorshipRequest.updateMany({
      where: {
        id: requestId,
        status: "PENDING",
        mentorProfile: { userId },
      },
      data: { status: "DECLINED", activePairKey: null },
    });
    if (result.count !== 1) {
      const request = await prisma.mentorshipRequest.findFirst({
        where: { id: requestId, mentorProfile: { userId } },
        select: { id: true },
      });
      if (!request) {
        throw new ApiError(404, "REQUEST_NOT_FOUND", "Mentorship request was not found.");
      }
      throw new ApiError(
        409,
        "REQUEST_NOT_PENDING",
        "Only pending requests can be declined.",
      );
    }

    const request = await prisma.mentorshipRequest.findUnique({
      where: { id: requestId },
      include: requestInclude,
    });
    if (!request) {
      throw new Error("Declined mentorship request could not be loaded.");
    }
    res.json({ request: toPublicRequest(request) });
  },
);

mentorshipRouter.post(
  "/requests/:requestId/cancel",
  requireRoles("CANDIDATE", "INDUSTRY", "ACADEMICIAN"),
  async (req: Request, res: Response) => {
    const requestId = z.string().min(1).max(30).parse(req.params.requestId);
    const userId = res.locals.user.id;
    const request = await prisma.mentorshipRequest.findFirst({
      where: {
        id: requestId,
        OR: [
          { candidateId: userId },
          { mentorProfile: { userId } },
        ],
      },
      select: { status: true, scheduledAt: true },
    });
    if (!request) {
      throw new ApiError(404, "REQUEST_NOT_FOUND", "Mentorship request was not found.");
    }
    if (request.status !== "PENDING" && request.status !== "ACCEPTED") {
      throw new ApiError(
        409,
        "REQUEST_CLOSED",
        "This mentorship request is already closed.",
      );
    }
    if (request.scheduledAt && request.scheduledAt <= new Date()) {
      throw new ApiError(
        409,
        "SESSION_ALREADY_STARTED",
        "A session cannot be cancelled after its scheduled start time.",
      );
    }

    const result = await prisma.mentorshipRequest.updateMany({
      where: {
        id: requestId,
        status: request.status,
        OR: [
          { candidateId: userId },
          { mentorProfile: { userId } },
        ],
        ...(request.status === "ACCEPTED"
          ? { scheduledAt: { gt: new Date() } }
          : { scheduledAt: null }),
      },
      data: { status: "CANCELLED", activePairKey: null },
    });
    if (result.count !== 1) {
      throw new ApiError(
        409,
        "REQUEST_CHANGED",
        "This request changed before it could be cancelled. Refresh and try again.",
      );
    }

    const cancelled = await prisma.mentorshipRequest.findUnique({
      where: { id: requestId },
      include: requestInclude,
    });
    if (!cancelled) {
      throw new Error("Cancelled mentorship request could not be loaded.");
    }
    res.json({ request: toPublicRequest(cancelled) });
  },
);
