import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import { config } from "../config.js";
import * as schema from "./schema.js";

if (!config.databaseUrl) {
  throw new Error("DATABASE_URL is required");
}

export const sqlClient = postgres(config.databaseUrl, {
  max: 10,
  idle_timeout: 20
});

export const db = drizzle(sqlClient, { schema });
