import "dotenv/config";
import bcrypt from "bcryptjs";
import { prisma } from "../server/prisma";
import { readHiddenPassword, readLine } from "./prompts";

async function main(): Promise<void> {
  const name = (await readLine("Administrator name: ")).trim();
  const email = (await readLine("Administrator email: ")).trim().toLowerCase();
  if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Enter a name and a valid email address.");
  }

  const password = await readHiddenPassword("Admin password (hidden): ");
  const confirmation = await readHiddenPassword("Confirm password (hidden): ");
  if (password.length < 12) {
    throw new Error("The administrator password must be at least 12 characters.");
  }
  if (password !== confirmation) {
    throw new Error("The passwords did not match.");
  }

  const passwordHash = await bcrypt.hash(password, 12);
  await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
      role: "ADMIN",
      status: "ACTIVE",
    },
  });
  console.log("Administrator created. Sign in using the Admin portal.");
}

main()
  .catch((error: unknown) => {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      console.error("An account already uses that email address.");
    } else {
      console.error(
        error instanceof Error ? error.message : "Administrator setup failed.",
      );
    }
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
