import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { plans, tasks } from "@/db/schema";

/** Done and total tasks of each brief's plan, by brief id. */
export async function taskCountsForBriefs(briefIds: string[]) {
  const counts = new Map<string, { done: number; total: number }>();
  if (!briefIds.length) return counts;
  const rows = await db
    .select({ briefId: plans.briefId, status: tasks.status })
    .from(plans)
    .innerJoin(tasks, eq(tasks.planId, plans.id))
    .where(inArray(plans.briefId, briefIds));
  for (const row of rows) {
    const c = counts.get(row.briefId) ?? { done: 0, total: 0 };
    c.total++;
    if (row.status === "done") c.done++;
    counts.set(row.briefId, c);
  }
  return counts;
}
