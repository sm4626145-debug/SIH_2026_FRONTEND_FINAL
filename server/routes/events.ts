import { Router } from "express";
import type { Request, Response } from "express";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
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

const eventSchema = z
  .object({
    title: z.string().trim().min(3).max(191),
    category: z.string().trim().min(3).max(60),
    description: z.string().trim().min(10).max(5000),
    startsAt: z.iso.datetime({ offset: true }).transform((value) => new Date(value)),
    endsAt: z
      .iso
      .datetime({ offset: true })
      .transform((value) => new Date(value))
      .nullable()
      .optional(),
    location: z.string().trim().max(191).nullable().optional(),
    meetingUrl: webUrlSchema,
    capacity: z.number().int().min(1).max(100000).nullable().optional(),
  })
  .superRefine((event, context) => {
    if (event.startsAt <= new Date()) {
      context.addIssue({
        code: "custom",
        path: ["startsAt"],
        message: "Choose a future start date and time.",
      });
    }
    if (event.endsAt && event.endsAt <= event.startsAt) {
      context.addIssue({
        code: "custom",
        path: ["endsAt"],
        message: "The end time must be after the start time.",
      });
    }
  });

const eventInclude = {
  createdBy: {
    select: {
      id: true,
      name: true,
      role: true,
      company: { select: { name: true } },
      academicianProfile: { select: { department: true } },
    },
  },
  _count: { select: { registrations: true } },
} as const;

type EventWithRelations = Prisma.CollaborationEventGetPayload<{
  include: typeof eventInclude;
}>;

function toPublicEvent(
  event: EventWithRelations,
  userId: string,
  registeredEventIds: ReadonlySet<string>,
) {
  const isOwner = event.createdById === userId;
  const isRegistered = registeredEventIds.has(event.id);
  return {
    id: event.id,
    title: event.title,
    category: event.category,
    description: event.description,
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    location: event.location,
    meetingUrl: isOwner || isRegistered ? event.meetingUrl : null,
    hasMeetingLink: Boolean(event.meetingUrl),
    capacity: event.capacity,
    registeredCount: event._count.registrations,
    cancelledAt: event.cancelledAt,
    organizer:
      event.createdBy.company?.name ??
      event.createdBy.academicianProfile?.department ??
      event.createdBy.name,
    ownerName: event.createdBy.name,
    isOwner,
    isRegistered,
    createdAt: event.createdAt,
  };
}

async function findEventWithRelations(eventId: string) {
  return prisma.collaborationEvent.findUnique({
    where: { id: eventId },
    include: eventInclude,
  });
}

function toEventData(body: z.output<typeof eventSchema>) {
  return {
    title: body.title,
    category: body.category,
    description: body.description,
    startsAt: body.startsAt,
    endsAt: body.endsAt ?? null,
    location: body.location || null,
    meetingUrl: body.meetingUrl || null,
    capacity: body.capacity ?? null,
  };
}

export const eventsRouter = Router();
eventsRouter.use(requireAuthenticatedUser);

eventsRouter.get("/", async (_req: Request, res: Response) => {
  const user = res.locals.user;
  const now = new Date();
  const visibleEvents: Prisma.CollaborationEventWhereInput[] = [
    { cancelledAt: null, startsAt: { gte: now } },
    { createdById: user.id },
  ];
  if (user.role === "CANDIDATE") {
    visibleEvents.push({
      registrations: { some: { candidateId: user.id } },
    });
  }
  const events = await prisma.collaborationEvent.findMany({
    where: { OR: visibleEvents },
    include: eventInclude,
    orderBy: [{ startsAt: "asc" }, { createdAt: "desc" }],
  });
  const registrations =
    user.role === "CANDIDATE"
      ? await prisma.collaborationEventRegistration.findMany({
          where: {
            candidateId: user.id,
            eventId: { in: events.map((event) => event.id) },
          },
          select: { eventId: true },
        })
      : [];
  const registeredEventIds = new Set(
    registrations.map((registration) => registration.eventId),
  );

  res.json({
    events: events.map((event) =>
      toPublicEvent(event, user.id, registeredEventIds),
    ),
  });
});

eventsRouter.post(
  "/",
  requireRoles("INDUSTRY", "ACADEMICIAN"),
  async (req: Request, res: Response) => {
    const body = eventSchema.parse(req.body);
    const user = res.locals.user;
    if (user.role === "INDUSTRY" && !user.company) {
      throw new ApiError(
        409,
        "COMPANY_PROFILE_REQUIRED",
        "Complete your company profile before creating an event.",
      );
    }

    const created = await prisma.collaborationEvent.create({
      data: { ...toEventData(body), createdById: user.id },
    });
    const event = await findEventWithRelations(created.id);
    if (!event) {
      throw new Error("Created event could not be loaded.");
    }
    res.status(201).json({
      event: toPublicEvent(event, user.id, new Set()),
    });
  },
);

eventsRouter.patch(
  "/:eventId",
  requireRoles("INDUSTRY", "ACADEMICIAN"),
  async (req: Request, res: Response) => {
    const eventId = z.string().min(1).max(30).parse(req.params.eventId);
    const body = eventSchema.parse(req.body);
    const user = res.locals.user;
    const current = await prisma.collaborationEvent.findFirst({
      where: { id: eventId, createdById: user.id },
    });
    if (!current) {
      throw new ApiError(404, "EVENT_NOT_FOUND", "Event was not found.");
    }
    if (current.cancelledAt) {
      throw new ApiError(409, "EVENT_CANCELLED", "A cancelled event cannot be edited.");
    }
    if (current.startsAt <= new Date()) {
      throw new ApiError(409, "EVENT_ALREADY_STARTED", "A started event cannot be edited.");
    }
    if (body.capacity !== null && body.capacity !== undefined &&
      body.capacity < current.registeredCount) {
      throw new ApiError(
        409,
        "CAPACITY_BELOW_REGISTRATIONS",
        "The seat limit cannot be lower than the current registrations.",
      );
    }

    const updatedCount = await prisma.collaborationEvent.updateMany({
      where: {
        id: current.id,
        createdById: user.id,
        startsAt: { gt: new Date() },
        cancelledAt: null,
        capacity: current.capacity,
        registeredCount: current.registeredCount,
      },
      data: toEventData(body),
    });
    if (updatedCount.count !== 1) {
      throw new ApiError(
        409,
        "EVENT_AVAILABILITY_CHANGED",
        "The event changed while you were editing it. Refresh and try again.",
      );
    }
    const event = await findEventWithRelations(current.id);
    if (!event) {
      throw new Error("Updated event could not be loaded.");
    }
    res.json({
      event: toPublicEvent(event, user.id, new Set()),
    });
  },
);

eventsRouter.post(
  "/:eventId/cancel",
  requireRoles("INDUSTRY", "ACADEMICIAN"),
  async (req: Request, res: Response) => {
    const eventId = z.string().min(1).max(30).parse(req.params.eventId);
    const user = res.locals.user;
    const result = await prisma.collaborationEvent.updateMany({
      where: {
        id: eventId,
        createdById: user.id,
        cancelledAt: null,
        startsAt: { gt: new Date() },
      },
      data: { cancelledAt: new Date() },
    });
    if (result.count !== 1) {
      const event = await prisma.collaborationEvent.findFirst({
        where: { id: eventId, createdById: user.id },
        select: { cancelledAt: true, startsAt: true },
      });
      if (!event) {
        throw new ApiError(404, "EVENT_NOT_FOUND", "Event was not found.");
      }
      throw new ApiError(
        409,
        event.cancelledAt ? "EVENT_CANCELLED" : "EVENT_ALREADY_STARTED",
        event.cancelledAt
          ? "This event has already been cancelled."
          : "A started event cannot be cancelled.",
      );
    }
    const updated = await findEventWithRelations(eventId);
    if (!updated) {
      throw new Error("Cancelled event could not be loaded.");
    }
    res.json({ event: toPublicEvent(updated, user.id, new Set()) });
  },
);

eventsRouter.post(
  "/:eventId/registrations",
  requireRoles("CANDIDATE"),
  async (req: Request, res: Response) => {
    const eventId = z.string().min(1).max(30).parse(req.params.eventId);
    const candidateId = res.locals.user.id;
    const now = new Date();

    await prisma.$transaction(async (transaction) => {
      const event = await transaction.collaborationEvent.findUnique({
        where: { id: eventId },
        select: {
          id: true,
          startsAt: true,
          cancelledAt: true,
          capacity: true,
          registeredCount: true,
        },
      });
      if (!event) {
        throw new ApiError(404, "EVENT_NOT_FOUND", "Event was not found.");
      }
      if (event.cancelledAt) {
        throw new ApiError(409, "EVENT_CANCELLED", "This event is no longer available.");
      }
      if (event.startsAt <= now) {
        throw new ApiError(409, "EVENT_ALREADY_STARTED", "Registration is closed.");
      }
      const existing = await transaction.collaborationEventRegistration.findUnique({
        where: {
          eventId_candidateId: { eventId, candidateId },
        },
        select: { id: true },
      });
      if (existing) {
        throw new ApiError(
          409,
          "ALREADY_REGISTERED",
          "You are already registered for this event.",
        );
      }
      if (
        event.capacity !== null &&
        event.registeredCount >= event.capacity
      ) {
        throw new ApiError(409, "EVENT_FULL", "This event has reached its seat limit.");
      }

      const claimedSeat = await transaction.collaborationEvent.updateMany({
        where: {
          id: event.id,
          startsAt: { gt: now },
          cancelledAt: null,
          capacity: event.capacity,
          registeredCount: event.registeredCount,
        },
        data: { registeredCount: { increment: 1 } },
      });
      if (claimedSeat.count !== 1) {
        throw new ApiError(
          409,
          "EVENT_AVAILABILITY_CHANGED",
          "Event availability changed. Refresh and try again.",
        );
      }

      await transaction.collaborationEventRegistration.create({
        data: { eventId, candidateId },
      });
    });

    res.status(201).json({ registered: true });
  },
);

eventsRouter.delete(
  "/:eventId/registrations/me",
  requireRoles("CANDIDATE"),
  async (req: Request, res: Response) => {
    const eventId = z.string().min(1).max(30).parse(req.params.eventId);
    const candidateId = res.locals.user.id;

    await prisma.$transaction(async (transaction) => {
      const event = await transaction.collaborationEvent.findUnique({
        where: { id: eventId },
        select: { id: true, startsAt: true, cancelledAt: true },
      });
      if (!event) {
        throw new ApiError(404, "EVENT_NOT_FOUND", "Event was not found.");
      }
      if (event.startsAt <= new Date() && !event.cancelledAt) {
        throw new ApiError(
          409,
          "EVENT_ALREADY_STARTED",
          "Registration can no longer be cancelled after an event starts.",
        );
      }

      const registration = await transaction.collaborationEventRegistration.deleteMany({
        where: { eventId, candidateId },
      });
      if (registration.count !== 1) {
        throw new ApiError(
          404,
          "REGISTRATION_NOT_FOUND",
          "Your event registration was not found.",
        );
      }
      const updated = await transaction.collaborationEvent.updateMany({
        where: { id: eventId, registeredCount: { gt: 0 } },
        data: { registeredCount: { decrement: 1 } },
      });
      if (updated.count !== 1) {
        throw new Error("Event registration count is inconsistent.");
      }
    });

    res.json({ registered: false });
  },
);
