import { Router } from "express";
import type { Request, Response } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../prisma";
import { ApiError } from "../errors";
import { requireAuthenticatedUser } from "../auth-middleware";
import { toPublicUser, type UserWithProfiles } from "../user-dto";

const commonRegistration = {
  name: z.string().trim().min(2).max(191),
  email: z.string().trim().email().max(191).transform((value) => value.toLowerCase()),
  password: z.string().min(12).max(128),
};

const registrationSchema = z.discriminatedUnion("role", [
  z.object({
    ...commonRegistration,
    role: z.literal("CANDIDATE"),
candidateId: z.string().trim().min(1).max(100),
university: z.string().trim().min(2).max(191),
course: z.string().trim().max(191).optional(),
studyYear: z.string().trim().max(40).optional(),
skills: z.array(z.string().trim().min(1)).default([]),
  }),
  z.object({
    ...commonRegistration,
    role: z.literal("INDUSTRY"),
    companyName: z.string().trim().min(2).max(191),
    designation: z.string().trim().min(2).max(100),
    sector: z.string().trim().max(100).optional(),
  }),
  z.object({
    ...commonRegistration,
    role: z.literal("ACADEMICIAN"),
    employeeId: z.string().trim().min(1).max(100),
    department: z.string().trim().min(2).max(191),
    designation: z.string().trim().max(100).optional(),
  }),
  z.object({
    ...commonRegistration,
    role: z.literal("INSTITUTION"),
    institutionName: z.string().trim().min(2).max(191),
    contactPerson: z.string().trim().min(2).max(191),
    institutionType: z.string().trim().max(100).optional(),
    affiliatedUniversity: z.string().trim().max(191).optional(),
  }),
]);

const loginSchema = z.object({
  email: z.string().trim().email().max(191).transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(128),
  role: z.enum(["CANDIDATE", "INDUSTRY", "ACADEMICIAN", "INSTITUTION", "ADMIN"]),
});

const profileInclude = {
  candidateProfile: true,
  company: true,
  academicianProfile: true,
  institutionProfile: true,
} as const;

function regenerateSession(req: Request): Promise<void> {
  return new Promise((resolve, reject) => {
    req.session.regenerate((error) => {
      if (error) reject(error);
      else resolve();
    });
  });
}

function saveSession(req: Request): Promise<void> {
  return new Promise((resolve, reject) => {
    req.session.save((error) => {
      if (error) reject(error);
      else resolve();
    });
  });
}

async function establishSession(req: Request, userId: string): Promise<void> {
  await regenerateSession(req);
  req.session.userId = userId;
  await saveSession(req);
}

export const authRouter = Router();

authRouter.post("/register", async (req: Request, res: Response) => {
  const body = registrationSchema.parse(req.body);
  const passwordHash = await bcrypt.hash(body.password, 12);
  const status = body.role === "CANDIDATE" ? "ACTIVE" : "PENDING";

  let user: UserWithProfiles;
  switch (body.role) {
    case "CANDIDATE":
      user = await prisma.user.create({
        data: {
          name: body.name,
          email: body.email,
          passwordHash,
          role: body.role,
          status,
        candidateProfile: {
          create: {
            candidateId: body.candidateId,
            university: body.university,
            course: body.course || null,
            studyYear: body.studyYear || null,
            skills: JSON.stringify(body.skills),
          },
        }, 
        },
        include: profileInclude,
      });
      break;
    case "INDUSTRY":
      user = await prisma.user.create({
        data: {
          name: body.name,
          email: body.email,
          passwordHash,
          role: body.role,
          status,
          company: {
            create: {
              name: body.companyName,
              sector: body.sector || null,
              contactDesignation: body.designation,
            },
          },
        },
        include: profileInclude,
      });
      break;
    case "ACADEMICIAN":
      user = await prisma.user.create({
        data: {
          name: body.name,
          email: body.email,
          passwordHash,
          role: body.role,
          status,
          academicianProfile: {
            create: {
              employeeId: body.employeeId,
              department: body.department,
              designation: body.designation || null,
            },
          },
        },
        include: profileInclude,
      });
      break;
    case "INSTITUTION":
      user = await prisma.user.create({
        data: {
          name: body.name,
          email: body.email,
          passwordHash,
          role: body.role,
          status,
          institutionProfile: {
            create: {
              institutionName: body.institutionName,
              contactPerson: body.contactPerson,
              institutionType: body.institutionType || null,
              affiliatedUniversity: body.affiliatedUniversity || null,
            },
          },
        },
        include: profileInclude,
      });
      break;
  }

  if (user.status === "ACTIVE") {
    await establishSession(req, user.id);
  }

  res.status(201).json({
    user: toPublicUser(user),
    requiresApproval: user.status === "PENDING",
  });
});

authRouter.post("/login", async (req: Request, res: Response) => {
  const body = loginSchema.parse(req.body);
  const user = await prisma.user.findUnique({
    where: { email: body.email },
    include: profileInclude,
  });

  if (!user || user.role !== body.role || !(await bcrypt.compare(body.password, user.passwordHash))) {
    throw new ApiError(401, "INVALID_CREDENTIALS", "Email or password is incorrect.");
  }

  if (user.status === "PENDING") {
    throw new ApiError(
      403,
      "ACCOUNT_PENDING",
      "Your account is awaiting administrator approval.",
    );
  }
  if (user.status !== "ACTIVE") {
    throw new ApiError(403, "ACCOUNT_DISABLED", "This account is not active.");
  }

  await establishSession(req, user.id);
  res.json({ user: toPublicUser(user) });
});

authRouter.get(
  "/me",
  requireAuthenticatedUser,
  (req: Request, res: Response) => {
    res.json({ user: toPublicUser(res.locals.user) });
  },
);

authRouter.post("/logout", (req: Request, res: Response) => {
  req.session.destroy((error) => {
    if (error) {
      res.status(500).json({
        error: {
          code: "LOGOUT_FAILED",
          message: "Could not end the session. Please try again.",
        },
      });
      return;
    }
    res.clearCookie("skillbridge.sid");
    res.status(204).end();
  });
});
