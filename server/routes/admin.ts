import { Router } from "express";
import type { Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../prisma";
import { ApiError } from "../errors";
import { requireAuthenticatedUser, requireRoles } from "../auth-middleware";

const reviewSchema = z.object({
  decision: z.enum(["APPROVE", "REJECT"]),
});

export const adminRouter = Router();
adminRouter.use(requireAuthenticatedUser, requireRoles("ADMIN"));

adminRouter.get("/pending-users", async (_req: Request, res: Response) => {
  const users = await prisma.user.findMany({
    where: {
      status: "PENDING",
      role: { in: ["INDUSTRY", "ACADEMICIAN", "INSTITUTION"] },
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
      company: { select: { name: true, sector: true, contactDesignation: true } },
      academicianProfile: {
        select: { employeeId: true, department: true, designation: true },
      },
      institutionProfile: {
        select: { institutionName: true, contactPerson: true, institutionType: true },
      },
    },
    orderBy: { createdAt: "asc" },
  });
  res.json({ users });
});

adminRouter.patch(
  "/users/:userId/review",
  async (req: Request, res: Response) => {
    const { decision } = reviewSchema.parse(req.body);
    const userId = z.string().min(1).max(30).parse(req.params.userId);
    const pendingUser = await prisma.user.findFirst({
      where: {
        id: userId,
        status: "PENDING",
        role: { in: ["INDUSTRY", "ACADEMICIAN", "INSTITUTION"] },
      },
      select: { id: true, status: true },
    });
    if (!pendingUser) {
      throw new ApiError(404, "PENDING_ACCOUNT_NOT_FOUND", "Pending account was not found.");
    }

    const user = await prisma.user.update({
      where: { id: pendingUser.id },
      data: {
        status: decision === "APPROVE" ? "ACTIVE" : "SUSPENDED",
        reviewedById: res.locals.user.id,
      },
      select: { id: true, email: true, role: true, status: true },
    });
    res.json({ user });
  },
);
