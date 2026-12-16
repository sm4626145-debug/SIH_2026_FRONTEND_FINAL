import { app } from "./app";
import { env } from "./env";
import { prisma } from "./prisma";

async function start(): Promise<void> {
  await prisma.$connect();

  const server = app.listen(env.API_PORT, "127.0.0.1", () => {
    console.log(`SkillBridge API listening at http://127.0.0.1:${env.API_PORT}`);
  });

  const shutdown = () => {
    server.close(() => {
      void prisma.$disconnect().then(() => process.exit(0));
    });
  };

  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

start().catch(async (error: unknown) => {
  console.error("Could not start the SkillBridge API:", error);
  await prisma.$disconnect();
  process.exitCode = 1;
});
