
import { app } from "./app";
import { env } from "./env";
import { prisma } from "./prisma";

async function start(): Promise<void> {
  await prisma.$connect();

  const port = Number(process.env.PORT ?? env.API_PORT);

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("Invalid server port");
  }

  const server = app.listen(port, "0.0.0.0", () => {
    console.log(`SkillBridge API listening on port ${port}`);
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
