import type { ErrorRequestHandler } from "express";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (
    typeof error === "object" &&
    error !== null &&
    "type" in error &&
    error.type === "entity.too.large"
  ) {
    res.status(413).json({
      error: {
        code: "REQUEST_TOO_LARGE",
        message: "The uploaded CSV is too large. Choose a file no larger than 1 MB.",
      },
    });
    return;
  }

  if (error instanceof ApiError) {
    res.status(error.status).json({
      error: { code: error.code, message: error.message },
    });
    return;
  }

  if (error instanceof ZodError) {
    res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Please check the submitted information.",
        details: error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      },
    });
    return;
  }

  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  ) {
    const target = error.meta?.target;
    const targetText = Array.isArray(target)
      ? target.filter((field): field is string => typeof field === "string").join(" ").toLowerCase()
      : typeof target === "string"
        ? target.toLowerCase()
        : "";

    if (targetText.includes("email")) {
      res.status(409).json({
        error: {
          code: "EMAIL_ALREADY_REGISTERED",
          message:
            "This email already has an account. Sign in using its existing role, or use a different email.",
        },
      });
      return;
    }

    if (targetText.includes("candidateid") || targetText.includes("candidate_id")) {
      res.status(409).json({
        error: {
          code: "CANDIDATE_ID_ALREADY_REGISTERED",
          message: "This Candidate ID is already registered. Use a unique Candidate ID.",
        },
      });
      return;
    }

    if (targetText.includes("employeeid") || targetText.includes("employee_id")) {
      res.status(409).json({
        error: {
          code: "EMPLOYEE_ID_ALREADY_REGISTERED",
          message: "This Employee ID is already registered. Use a unique Employee ID.",
        },
      });
      return;
    }

    res.status(409).json({
      error: {
        code: "ALREADY_EXISTS",
        message: "A record with that information already exists.",
      },
    });
    return;
  }

  console.error("Unhandled API error:", error);
  res.status(500).json({
    error: {
      code: "INTERNAL_ERROR",
      message: "Something went wrong. Please try again.",
    },
  });
};
