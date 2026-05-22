import { eq } from "drizzle-orm";

import { config } from "../config.js";
import { hashPassword } from "../auth/password.js";
import { db } from "../db/client.js";
import { users } from "../db/schema.js";

const force = process.argv.includes("--force");

if (!config.adminUsername || !config.adminPassword) {
  throw new Error("ADMIN_USERNAME and ADMIN_PASSWORD are required");
}

const [existing] = await db.select().from(users).where(eq(users.username, config.adminUsername)).limit(1);
const passwordHash = await hashPassword(config.adminPassword);

if (existing && !force) {
  console.log(`Admin user '${config.adminUsername}' already exists. Re-run with --force to reset password.`);
  process.exit(0);
}

if (existing) {
  await db.update(users).set({ passwordHash }).where(eq(users.id, existing.id));
  console.log(`Updated admin user '${config.adminUsername}'.`);
} else {
  await db.insert(users).values({ username: config.adminUsername, passwordHash });
  console.log(`Created admin user '${config.adminUsername}'.`);
}

process.exit(0);
