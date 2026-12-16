import { Router } from "express";
import {
  ChallengeEntryStatus,
  ChallengeEntryType,
  ChallengeInvitationStatus,
  InnovationChallengeStatus,
} from "@prisma/client";
import { z } from "zod";
import { prisma } from "../prisma";
import { ApiError } from "../errors";
import { requireAuthenticatedUser, requireRoles } from "../auth-middleware";

const httpUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .url()
  .refine((value) => /^https?:\/\//i.test(value), "Use an http or https URL.")
  .nullable()
  .optional();

const challengeSchema = z
  .object({
    title: z.string().trim().min(3).max(191),
    domain: z.string().trim().min(2).max(100),
    description: z.string().trim().min(20).max(5000),
    prize: z.string().trim().max(191).nullable().optional(),
    deadline: z.iso.datetime({ offset: true }).transform((value) => new Date(value)),
  })
  .refine((challenge) => challenge.deadline > new Date(), {
    path: ["deadline"],
    message: "Choose a future deadline.",
  });

const entrySchema = z
  .object({
    type: z.enum(ChallengeEntryType),
    proposal: z.string().trim().min(20).max(5000),
    projectUrl: httpUrlSchema,
    teammateEmails: z.array(z.string().trim().email().max(191).transform((email) => email.toLowerCase())).max(4),
  })
  .superRefine((entry, context) => {
    if (new Set(entry.teammateEmails).size !== entry.teammateEmails.length) {
      context.addIssue({
        code: "custom",
        path: ["teammateEmails"],
        message: "Each teammate email may only be entered once.",
      });
    }
    if (entry.type === "INDIVIDUAL" && entry.teammateEmails.length !== 0) {
      context.addIssue({
        code: "custom",
        path: ["teammateEmails"],
        message: "Individual entries cannot include teammates.",
      });
    }
    if (entry.type === "TEAM" && entry.teammateEmails.length < 1) {
      context.addIssue({
        code: "custom",
        path: ["teammateEmails"],
        message: "A team must include at least one other candidate.",
      });
    }
  });

const invitationListSchema = z
  .object({
    teammateEmails: z
      .array(
        z
          .string()
          .trim()
          .email()
          .max(191)
          .transform((email) => email.toLowerCase()),
      )
      .min(1)
      .max(4),
  })
  .superRefine((body, context) => {
    if (new Set(body.teammateEmails).size !== body.teammateEmails.length) {
      context.addIssue({
        code: "custom",
        path: ["teammateEmails"],
        message: "Each teammate email may only be entered once.",
      });
    }
  });

const invitationDecisionSchema = z.object({
  decision: z.enum(["ACCEPT", "DECLINE"]),
});

const challengeStatusSchema = z.object({
  status: z.enum([InnovationChallengeStatus.CLOSED, InnovationChallengeStatus.CANCELLED]),
});

const entryStatusSchema = z.object({
  status: z.enum([
    ChallengeEntryStatus.SHORTLISTED,
    ChallengeEntryStatus.SELECTED,
    ChallengeEntryStatus.REJECTED,
  ]),
});

function assertNoConflictingTeamMembers(
  emailCandidates: { id: string; email: string }[],
  emails: string[],
  captainId: string,
) {
  if (emailCandidates.some((candidate) => candidate.id === captainId)) {
    throw new ApiError(400, "TEAM_INVITES_SELF", "You cannot invite yourself.");
  }
  if (emailCandidates.length !== emails.length) {
    throw new ApiError(
      400,
      "TEAMMATE_NOT_FOUND",
      "Every teammate must have an active candidate account. Check the email addresses and try again.",
    );
  }
}

export const challengesRouter = Router();
challengesRouter.use(requireAuthenticatedUser);

challengesRouter.get("/", async (_req, res) => {
  const user = res.locals.user;
  if (user.role !== "CANDIDATE" && user.role !== "INDUSTRY") {
    throw new ApiError(403, "FORBIDDEN", "Challenges are not available for this role.");
  }
  if (user.role === "INDUSTRY" && !user.company) {
    throw new ApiError(409, "COMPANY_PROFILE_REQUIRED", "Complete your company profile first.");
  }

  const challenges = await prisma.innovationChallenge.findMany({
    where:
      user.role === "INDUSTRY"
        ? { companyId: user.company!.id }
        : { status: "OPEN", deadline: { gte: new Date() } },
    include: {
      company: { select: { name: true } },
    },
    orderBy: [{ deadline: "asc" }, { createdAt: "desc" }],
  });

  res.json({
    challenges: challenges.map((challenge) => ({
      id: challenge.id,
      title: challenge.title,
      domain: challenge.domain,
      description: challenge.description,
      prize: challenge.prize,
      deadline: challenge.deadline,
      status: challenge.status,
      companyName: challenge.company.name,
      createdAt: challenge.createdAt,
    })),
  });
});

challengesRouter.post(
  "/",
  requireRoles("INDUSTRY"),
  async (req, res) => {
    const body = challengeSchema.parse(req.body);
    const companyId = res.locals.user.company?.id;
    if (!companyId) {
      throw new ApiError(409, "COMPANY_PROFILE_REQUIRED", "Complete your company profile first.");
    }
    const challenge = await prisma.innovationChallenge.create({
      data: {
        companyId,
        title: body.title,
        domain: body.domain,
        description: body.description,
        prize: body.prize || null,
        deadline: body.deadline,
      },
      include: { company: { select: { name: true } } },
    });
    res.status(201).json({
      challenge: {
        id: challenge.id,
        title: challenge.title,
        domain: challenge.domain,
        description: challenge.description,
        prize: challenge.prize,
        deadline: challenge.deadline,
        status: challenge.status,
        companyName: challenge.company.name,
        createdAt: challenge.createdAt,
      },
    });
  },
);

challengesRouter.patch(
  "/:challengeId/status",
  requireRoles("INDUSTRY"),
  async (req, res) => {
    const challengeId = z.string().min(1).max(30).parse(req.params.challengeId);
    const { status } = challengeStatusSchema.parse(req.body);
    const companyId = res.locals.user.company?.id;
    if (!companyId) {
      throw new ApiError(409, "COMPANY_PROFILE_REQUIRED", "Complete your company profile first.");
    }
    const updated = await prisma.innovationChallenge.updateMany({
      where: { id: challengeId, companyId, status: "OPEN" },
      data: { status },
    });
    if (updated.count !== 1) {
      throw new ApiError(
        404,
        "CHALLENGE_NOT_FOUND_OR_CLOSED",
        "Open challenge was not found for your company.",
      );
    }
    res.json({ id: challengeId, status });
  },
);

challengesRouter.get(
  "/:challengeId/entries",
  requireRoles("INDUSTRY"),
  async (req, res) => {
    const challengeId = z.string().min(1).max(30).parse(req.params.challengeId);
    const companyId = res.locals.user.company?.id;
    if (!companyId) {
      throw new ApiError(409, "COMPANY_PROFILE_REQUIRED", "Complete your company profile first.");
    }
    const challenge = await prisma.innovationChallenge.findFirst({
      where: { id: challengeId, companyId },
      select: { id: true },
    });
    if (!challenge) {
      throw new ApiError(404, "CHALLENGE_NOT_FOUND", "Challenge was not found.");
    }
    const entries = await prisma.challengeEntry.findMany({
      where: {
        challengeId,
        status: { notIn: ["DRAFT", "WITHDRAWN"] },
      },
      include: {
        candidate: {
          select: {
            name: true,
            candidateProfile: {
              select: { university: true, course: true, studyYear: true },
            },
          },
        },
        invitations: {
          where: { status: "ACCEPTED" },
          include: {
            candidate: {
              select: {
                name: true,
                candidateProfile: {
                  select: { university: true, course: true, studyYear: true },
                },
              },
            },
          },
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: { createdAt: "desc" },
    });
    res.json({
      entries: entries.map((entry) => ({
        id: entry.id,
        type: entry.type,
        proposal: entry.proposal,
        projectUrl: entry.projectUrl,
        status: entry.status,
        createdAt: entry.createdAt,
        captain: {
          name: entry.candidate.name,
          profile: entry.candidate.candidateProfile,
        },
        teammates: entry.invitations.map((invitation) => ({
          name: invitation.candidate.name,
          profile: invitation.candidate.candidateProfile,
        })),
      })),
    });
  },
);

challengesRouter.patch(
  "/entries/:entryId/status",
  requireRoles("INDUSTRY"),
  async (req, res) => {
    const entryId = z.string().min(1).max(30).parse(req.params.entryId);
    const { status } = entryStatusSchema.parse(req.body);
    const companyId = res.locals.user.company?.id;
    if (!companyId) {
      throw new ApiError(409, "COMPANY_PROFILE_REQUIRED", "Complete your company profile first.");
    }
    const updated = await prisma.challengeEntry.updateMany({
      where: {
        id: entryId,
        status: { in: ["SUBMITTED", "SHORTLISTED", "SELECTED", "REJECTED"] },
        challenge: { companyId },
      },
      data: { status },
    });
    if (updated.count !== 1) {
      throw new ApiError(404, "ENTRY_NOT_FOUND", "Submitted entry was not found for your company.");
    }
    res.json({ id: entryId, status });
  },
);

challengesRouter.get(
  "/entries/mine",
  requireRoles("CANDIDATE"),
  async (_req, res) => {
    const candidateId = res.locals.user.id as string;
    const entries = await prisma.challengeEntry.findMany({
      where: {
        OR: [
          { candidateId },
          {
            invitations: {
              some: {
                candidateId,
                status: ChallengeInvitationStatus.ACCEPTED,
              },
            },
          },
        ],
      },
      include: {
        challenge: {
          include: { company: { select: { name: true } } },
        },
        invitations: {
          include: { candidate: { select: { name: true, email: true } } },
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: { createdAt: "desc" },
    });
    res.json({
      entries: entries.map((entry) => ({
        id: entry.id,
        isCaptain: entry.candidateId === candidateId,
        type: entry.type,
        proposal: entry.proposal,
        projectUrl: entry.projectUrl,
        status: entry.status,
        createdAt: entry.createdAt,
        challenge: {
          id: entry.challenge.id,
          title: entry.challenge.title,
          deadline: entry.challenge.deadline,
          status: entry.challenge.status,
          companyName: entry.challenge.company.name,
        },
        teammates: entry.invitations.map((invitation) => ({
          id: invitation.id,
          name: invitation.candidate.name,
          email: invitation.candidate.email,
          status: invitation.status,
        })),
      })),
    });
  },
);

challengesRouter.get(
  "/invitations/mine",
  requireRoles("CANDIDATE"),
  async (_req, res) => {
    const invitations = await prisma.challengeTeamInvitation.findMany({
      where: { candidateId: res.locals.user.id },
      include: {
        challenge: {
          include: { company: { select: { name: true } } },
        },
        entry: {
          select: {
            id: true,
            type: true,
            status: true,
            candidate: { select: { name: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });
    res.json({
      invitations: invitations.map((invitation) => ({
        id: invitation.id,
        status: invitation.status,
        createdAt: invitation.createdAt,
        captainName: invitation.entry.candidate.name,
        entryStatus: invitation.entry.status,
        challenge: {
          id: invitation.challenge.id,
          title: invitation.challenge.title,
          deadline: invitation.challenge.deadline,
          companyName: invitation.challenge.company.name,
        },
      })),
    });
  },
);

challengesRouter.post(
  "/:challengeId/entries",
  requireRoles("CANDIDATE"),
  async (req, res) => {
    const challengeId = z.string().min(1).max(30).parse(req.params.challengeId);
    const body = entrySchema.parse(req.body);
    const candidateId = res.locals.user.id as string;
    const emails = body.teammateEmails;

    const created = await prisma.$transaction(async (transaction) => {
      const challenge = await transaction.innovationChallenge.findUnique({
        where: { id: challengeId },
        select: { id: true, status: true, deadline: true },
      });
      if (!challenge || challenge.status !== "OPEN") {
        throw new ApiError(404, "CHALLENGE_NOT_OPEN", "This challenge is not open for entries.");
      }
      if (challenge.deadline <= new Date()) {
        throw new ApiError(409, "CHALLENGE_DEADLINE_PASSED", "The challenge deadline has passed.");
      }

      const teammates = await transaction.user.findMany({
        where: { email: { in: emails }, role: "CANDIDATE", status: "ACTIVE" },
        select: { id: true, email: true },
      });
      assertNoConflictingTeamMembers(
        teammates,
        emails,
        candidateId,
      );
      const participantIds = [candidateId, ...teammates.map((teammate) => teammate.id)];
      const conflicts = await transaction.challengeEntry.findMany({
        where: {
          challengeId,
          OR: [
            { candidateId: { in: participantIds } },
            { invitations: { some: { candidateId: { in: participantIds } } } },
          ],
        },
        select: { id: true },
        take: 1,
      });
      if (conflicts.length > 0) {
        throw new ApiError(
          409,
          "CANDIDATE_ALREADY_INVOLVED",
          "You or a teammate already has an entry or invitation for this challenge.",
        );
      }

      return transaction.challengeEntry.create({
        data: {
          challengeId,
          candidateId,
          type: body.type,
          proposal: body.proposal,
          projectUrl: body.projectUrl || null,
          status: body.type === "TEAM" ? "DRAFT" : "SUBMITTED",
          invitations: {
            create: teammates.map((teammate) => ({
              challengeId,
              candidateId: teammate.id,
              invitedEmail: teammate.email,
            })),
          },
        },
        select: { id: true, type: true, status: true },
      });
    });

    res.status(201).json({ entry: created });
  },
);

challengesRouter.put(
  "/entries/:entryId/invitations",
  requireRoles("CANDIDATE"),
  async (req, res) => {
    const entryId = z.string().min(1).max(30).parse(req.params.entryId);
    const { teammateEmails } = invitationListSchema.parse(req.body);
    const candidateId = res.locals.user.id as string;

    await prisma.$transaction(async (transaction) => {
      const entry = await transaction.challengeEntry.findFirst({
        where: { id: entryId, candidateId, type: "TEAM", status: "DRAFT" },
        select: {
          id: true,
          challengeId: true,
          challenge: { select: { status: true, deadline: true } },
        },
      });
      if (!entry) {
        throw new ApiError(404, "TEAM_DRAFT_NOT_FOUND", "An editable team draft was not found.");
      }
      if (entry.challenge.status !== "OPEN" || entry.challenge.deadline <= new Date()) {
        throw new ApiError(409, "CHALLENGE_NOT_OPEN", "This challenge is no longer accepting team changes.");
      }

      const teammates = await transaction.user.findMany({
        where: { email: { in: teammateEmails }, role: "CANDIDATE", status: "ACTIVE" },
        select: { id: true, email: true },
      });
      assertNoConflictingTeamMembers(
        teammates,
        teammateEmails,
        candidateId,
      );
      const participantIds = [candidateId, ...teammates.map((teammate) => teammate.id)];
      const conflicts = await transaction.challengeEntry.findMany({
        where: {
          challengeId: entry.challengeId,
          id: { not: entry.id },
          OR: [
            { candidateId: { in: participantIds } },
            { invitations: { some: { candidateId: { in: participantIds } } } },
          ],
        },
        select: { id: true },
        take: 1,
      });
      if (conflicts.length > 0) {
        throw new ApiError(
          409,
          "CANDIDATE_ALREADY_INVOLVED",
          "A teammate already has an entry or invitation for this challenge.",
        );
      }

      const existingInvitations =
        await transaction.challengeTeamInvitation.findMany({
          where: { entryId: entry.id },
          select: { id: true, candidateId: true, status: true },
        });
      const desiredCandidateIds = new Set(teammates.map((teammate) => teammate.id));
      await transaction.challengeTeamInvitation.deleteMany({
        where: {
          entryId: entry.id,
          candidateId: { notIn: [...desiredCandidateIds] },
        },
      });
      for (const invitation of existingInvitations) {
        if (
          desiredCandidateIds.has(invitation.candidateId) &&
          invitation.status === ChallengeInvitationStatus.DECLINED
        ) {
          await transaction.challengeTeamInvitation.update({
            where: { id: invitation.id },
            data: { status: ChallengeInvitationStatus.PENDING },
          });
        }
      }
      const existingCandidateIds = new Set(
        existingInvitations.map((invitation) => invitation.candidateId),
      );
      const newTeammates = teammates.filter(
        (teammate) => !existingCandidateIds.has(teammate.id),
      );
      if (newTeammates.length > 0) {
        await transaction.challengeTeamInvitation.createMany({
          data: newTeammates.map((teammate) => ({
            challengeId: entry.challengeId,
            entryId: entry.id,
            candidateId: teammate.id,
            invitedEmail: teammate.email,
          })),
        });
      }
    });
    res.json({ entryId, updated: true });
  },
);

challengesRouter.post(
  "/entries/:entryId/submit",
  requireRoles("CANDIDATE"),
  async (req, res) => {
    const entryId = z.string().min(1).max(30).parse(req.params.entryId);
    const candidateId = res.locals.user.id as string;

    const result = await prisma.$transaction(async (transaction) => {
      const entry = await transaction.challengeEntry.findFirst({
        where: { id: entryId, candidateId, type: "TEAM", status: "DRAFT" },
        include: {
          challenge: { select: { status: true, deadline: true } },
          invitations: { select: { status: true } },
        },
      });
      if (!entry) {
        throw new ApiError(404, "TEAM_DRAFT_NOT_FOUND", "An editable team draft was not found.");
      }
      if (entry.challenge.status !== "OPEN" || entry.challenge.deadline <= new Date()) {
        throw new ApiError(409, "CHALLENGE_NOT_OPEN", "This challenge is no longer accepting entries.");
      }
      if (
        entry.invitations.length === 0 ||
        entry.invitations.some(
          (invitation) => invitation.status !== ChallengeInvitationStatus.ACCEPTED,
        )
      ) {
        throw new ApiError(
          409,
          "TEAM_NOT_CONFIRMED",
          "Every invited teammate must accept before the proposal can be submitted.",
        );
      }
      const updated = await transaction.challengeEntry.update({
        where: { id: entry.id },
        data: { status: "SUBMITTED" },
        select: { id: true, status: true },
      });
      return updated;
    });
    res.json({ entry: result });
  },
);

challengesRouter.post(
  "/invitations/:invitationId/decision",
  requireRoles("CANDIDATE"),
  async (req, res) => {
    const invitationId = z.string().min(1).max(30).parse(req.params.invitationId);
    const { decision } = invitationDecisionSchema.parse(req.body);
    const candidateId = res.locals.user.id as string;
    const status =
      decision === "ACCEPT"
        ? ChallengeInvitationStatus.ACCEPTED
        : ChallengeInvitationStatus.DECLINED;

    await prisma.$transaction(async (transaction) => {
      const invitation = await transaction.challengeTeamInvitation.findFirst({
        where: {
          id: invitationId,
          candidateId,
          status: ChallengeInvitationStatus.PENDING,
        },
        include: {
          challenge: { select: { status: true, deadline: true } },
          entry: { select: { status: true } },
        },
      });
      if (!invitation || invitation.entry.status !== "DRAFT") {
        throw new ApiError(
          404,
          "INVITATION_NOT_PENDING",
          "This team invitation is no longer awaiting a response.",
        );
      }
      if (
        decision === "ACCEPT" &&
        (invitation.challenge.status !== "OPEN" ||
          invitation.challenge.deadline <= new Date())
      ) {
        throw new ApiError(
          409,
          "CHALLENGE_NOT_OPEN",
          "This challenge is no longer accepting team members.",
        );
      }
      await transaction.challengeTeamInvitation.update({
        where: { id: invitation.id },
        data: { status },
      });
    });
    res.json({ invitationId, status });
  },
);
