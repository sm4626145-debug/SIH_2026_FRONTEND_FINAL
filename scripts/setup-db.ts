import { createConnection } from "mysql2/promise";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { readHiddenPassword } from "./prompts";

const envPath = path.join(process.cwd(), ".env");

function makePassword(): string {
  return randomBytes(32).toString("hex");
}

async function main(): Promise<void> {
  if (existsSync(envPath)) {
    throw new Error(
      ".env already exists. It was left untouched; review it before rerunning setup.",
    );
  }

  const rootPassword = await readHiddenPassword(
    "MySQL root password (input is hidden): ",
  );
  if (!rootPassword) {
    throw new Error("A MySQL root password is required.");
  }

  const appPassword = makePassword();
  const migratorPassword = makePassword();
  const connection = await createConnection({
    host: "127.0.0.1",
    port: 3306,
    user: "root",
    password: rootPassword,
  });

  try {
    await connection.query(
      "CREATE DATABASE IF NOT EXISTS `skillbridge` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
    );
    await connection.query(
      "CREATE DATABASE IF NOT EXISTS `skillbridge_shadow` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
    );

    await connection.query(
      "CREATE USER IF NOT EXISTS 'skillbridge_app'@'127.0.0.1' IDENTIFIED BY ?",
      [appPassword],
    );
    await connection.query(
      "ALTER USER 'skillbridge_app'@'127.0.0.1' IDENTIFIED BY ?",
      [appPassword],
    );
    await connection.query(
      "GRANT SELECT, INSERT, UPDATE, DELETE ON `skillbridge`.* TO 'skillbridge_app'@'127.0.0.1'",
    );

    await connection.query(
      "CREATE USER IF NOT EXISTS 'skillbridge_migrator'@'127.0.0.1' IDENTIFIED BY ?",
      [migratorPassword],
    );
    await connection.query(
      "ALTER USER 'skillbridge_migrator'@'127.0.0.1' IDENTIFIED BY ?",
      [migratorPassword],
    );
    await connection.query(
      "GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, DROP, INDEX, REFERENCES ON `skillbridge`.* TO 'skillbridge_migrator'@'127.0.0.1'",
    );
    await connection.query(
      "GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, DROP, INDEX, REFERENCES ON `skillbridge_shadow`.* TO 'skillbridge_migrator'@'127.0.0.1'",
    );

    const sessionSecret = randomBytes(48).toString("hex");
    const envContents = [
      "NODE_ENV=development",
      "API_PORT=3001",
      "WEB_ORIGINS=http://localhost:8443,http://127.0.0.1:8443",
      `DATABASE_URL=mysql://skillbridge_app:${appPassword}@127.0.0.1:3306/skillbridge`,
      `MIGRATION_DATABASE_URL=mysql://skillbridge_migrator:${migratorPassword}@127.0.0.1:3306/skillbridge`,
      `SHADOW_DATABASE_URL=mysql://skillbridge_migrator:${migratorPassword}@127.0.0.1:3306/skillbridge_shadow`,
      `SESSION_SECRET=${sessionSecret}`,
      "",
    ].join("\n");

    await writeFile(envPath, envContents, { encoding: "utf8", flag: "wx" });
    console.log("Created the local SkillBridge databases and least-privilege users.");
    console.log("Saved generated application secrets in the ignored .env file.");
    console.log("Your MySQL root password was not saved.");
  } finally {
    await connection.end();
  }
}

main().catch((error: unknown) => {
  console.error(
    error instanceof Error ? error.message : "Database setup failed.",
  );
  process.exitCode = 1;
});
