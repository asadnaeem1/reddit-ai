import { db } from "./db/client.js";
import { actions } from "./db/schema.js";

export async function recordAction(
  userId: number | null,
  action: string,
  targetTable: string,
  targetId: number | null,
  payload: Record<string, unknown> = {}
): Promise<void> {
  await db.insert(actions).values({
    userId,
    action,
    targetTable,
    targetId,
    payload
  });
}
