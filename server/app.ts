import express from "express";
import session from "express-session";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { env } from "./env";
import { PrismaSessionStore } from "./session-store";
import { authRouter } from "./routes/auth";
import { profilesRouter } from "./routes/profiles";
import { opportunitiesRouter, applicationsRouter } from "./routes/opportunities";
import { adminRouter } from "./routes/admin";
import { assessmentsRouter } from "./routes/assessments";
import { portfolioRouter } from "./routes/portfolio";
import { eventsRouter } from "./routes/events";
import { mentorshipRouter } from "./routes/mentorship";
import { industryDashboardRouter } from "./routes/industry-dashboard";
import { challengesRouter } from "./routes/challenges";
import { academicCoursesRouter } from "./routes/academic-courses";
import { academicPublicationsRouter } from "./routes/academic-publications";
import { academicResearchProjectsRouter } from "./routes/academic-research-projects";
import { academicRecognitionsRouter } from "./routes/academic-recognitions";
import { learningProgramsRouter } from "./routes/learning-programs";
import { academicDashboardRouter } from "./routes/academic-dashboard";
import { researchInterestsRouter } from "./routes/research-interests";
import { academicPlacementReportsRouter } from "./routes/academic-placement-reports";
import { institutionPlacementsRouter } from "./routes/institution-placements";
import { institutionLabourRouter } from "./routes/institution-labour";
import { institutionDashboardRouter } from "./routes/institution-dashboard";
import { errorHandler } from "./errors";
import { prisma } from "./prisma";

export const app = express();
app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use(helmet());
app.use(express.json({ limit: "64kb" }));
app.use(
  session({
    name: "skillbridge.sid",
    secret: env.SESSION_SECRET,
    store: new PrismaSessionStore(),
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: "/",
    },
  }),
);

app.use((req, res, next) => {
  if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
    const origin = req.get("origin");
    if (origin && !env.WEB_ORIGINS.includes(origin)) {
      res.status(403).json({
        error: {
          code: "ORIGIN_NOT_ALLOWED",
          message: "This request origin is not allowed.",
        },
      });
      return;
    }
  }
  next();
});

const authenticationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

app.get("/api/health", async (_req, res, next) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: "ok", database: "connected" });
  } catch (error) {
    next(error);
  }
});

app.use("/api/auth/login", authenticationLimiter);
app.use("/api/auth/register", authenticationLimiter);
app.use("/api/auth", authRouter);
app.use("/api/profiles", profilesRouter);
app.use("/api/opportunities", opportunitiesRouter);
app.use("/api/applications", applicationsRouter);
app.use("/api/admin", adminRouter);
app.use("/api/assessments", assessmentsRouter);
app.use("/api/portfolio", portfolioRouter);
app.use("/api/events", eventsRouter);
app.use("/api/mentorship", mentorshipRouter);
app.use("/api/industry", industryDashboardRouter);
app.use("/api/challenges", challengesRouter);
app.use("/api/academic-courses", academicCoursesRouter);
app.use("/api/academic-publications", academicPublicationsRouter);
app.use("/api/academic-research-projects", academicResearchProjectsRouter);
app.use("/api/academic-recognitions", academicRecognitionsRouter);
app.use("/api/learning-programs", learningProgramsRouter);
app.use("/api/academician-dashboard", academicDashboardRouter);
app.use("/api/research-interests", researchInterestsRouter);
app.use("/api/academic-placement-reports", academicPlacementReportsRouter);
app.use("/api/institution-placements", institutionPlacementsRouter);
app.use("/api/institution-labour", institutionLabourRouter);
app.use("/api/institution-dashboard", institutionDashboardRouter);

app.use("/api", (_req, res) => {
  res.status(404).json({
    error: { code: "NOT_FOUND", message: "API endpoint was not found." },
  });
});

app.use(errorHandler);
