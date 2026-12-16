import type { NextFunction, Request, RequestHandler, Response } from "express";
import { UserRole } from "@prisma/client";
import { prisma } from "./prisma";
import { ApiError } from "./errors";

export async function requireAuthenticatedUser(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.session.userId;
    if (!userId) {
      throw new ApiError(401, "AUTH_REQUIRED", "Please sign in to continue.");
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        candidateProfile: true,
        company: true,
        academicianProfile: true,
        institutionProfile: true,
      },
    });

    if (!user || user.status !== "ACTIVE") {
      req.session.destroy(() => undefined);
      throw new ApiError(401, "AUTH_REQUIRED", "Please sign in to continue.");
    }

    res.locals.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

export function requireRoles(...roles: UserRole[]): RequestHandler {
  return (_req, res, next) => {
    const user = res.locals.user;
    if (!user || !roles.includes(user.role)) {
      next(new ApiError(403, "FORBIDDEN", "You do not have permission to do that."));
      return;
    }
    next();
  };
}
