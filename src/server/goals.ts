import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { briefs, goals, initiatives, metricResults, metrics } from "@/db/schema";
import { FRAMEWORKS, GOAL_STATUSES, HEALTHS, keysOf } from "@/lib/labels";
import { type Actor, isPerson, notFound, Refused, requireWriter } from "./actor";
import { taskCountsForBriefs } from "./progress";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date such as 2026-12-31");

export const goalInput = z.object({
  title: z.string().trim().min(1, "Give the goal a title").max(200),
  description: z.string().max(5000).default(""),
  framework: z.enum(FRAMEWORKS),
  ownerId: z.string().min(1, "Choose an owner"),
  targetDate: date.nullable().default(null),
  status: z.enum(keysOf(GOAL_STATUSES)),
  health: z.enum(keysOf(HEALTHS)),
  confidence: z.coerce.number().int().min(0).max(100),
});
export const updateGoalInput = goalInput.extend({ id: z.string() });
export const goalFilters = z.object({
  framework: z.string().optional(),
  ownerId: z.string().optional(),
  status: z.string().optional(),
});
export const metricInput = z.object({
  goalId: z.string(),
  name: z.string().trim().min(1, "Name the metric").max(120),
  unit: z.string().trim().max(30).default(""),
  target: z.coerce.number(),
});
export const resultInput = z.object({
  metricId: z.string(),
  period: z.string().trim().min(1, "Give a period, such as 2026-Q3").max(30),
  target: z.coerce.number(),
  actual: z.coerce.number(),
});

export async function listGoals(actor: Actor, filters: z.infer<typeof goalFilters>) {
  const conditions = [eq(goals.orgId, actor.orgId)];
  if (filters.framework) conditions.push(eq(goals.framework, filters.framework));
  if (filters.ownerId) conditions.push(eq(goals.ownerId, filters.ownerId));
  if (filters.status) conditions.push(eq(goals.status, filters.status));
  return db
    .select()
    .from(goals)
    .where(and(...conditions))
    .orderBy(goals.targetDate, goals.createdAt);
}

export async function loadGoal(actor: Actor, id: string) {
  const [goal] = await db
    .select()
    .from(goals)
    .where(and(eq(goals.id, id), eq(goals.orgId, actor.orgId)));
  return goal ?? notFound("goal");
}

export async function getGoal(actor: Actor, id: string) {
  const goal = await loadGoal(actor, id);
  const metricRows = await db
    .select()
    .from(metrics)
    .where(eq(metrics.goalId, id))
    .orderBy(metrics.createdAt);
  const results = metricRows.length
    ? await db
        .select()
        .from(metricResults)
        .where(inArray(metricResults.metricId, metricRows.map((m) => m.id)))
        .orderBy(metricResults.period)
    : [];
  const linked = await db
    .select()
    .from(initiatives)
    .where(and(eq(initiatives.goalId, id), eq(initiatives.orgId, actor.orgId)))
    .orderBy(initiatives.createdAt);
  const briefRows = linked.length
    ? await db
        .select({ id: briefs.id, initiativeId: briefs.initiativeId })
        .from(briefs)
        .where(inArray(briefs.initiativeId, linked.map((i) => i.id)))
    : [];
  const counts = await taskCountsForBriefs(briefRows.map((b) => b.id));
  return {
    goal,
    metrics: metricRows.map((metric) => ({
      ...metric,
      results: results.filter((r) => r.metricId === metric.id),
    })),
    initiatives: linked.map((initiative) => {
      const mine = briefRows.filter((b) => b.initiativeId === initiative.id);
      const done = mine.reduce((n, b) => n + (counts.get(b.id)?.done ?? 0), 0);
      const total = mine.reduce((n, b) => n + (counts.get(b.id)?.total ?? 0), 0);
      return { ...initiative, briefs: mine.length, done, total };
    }),
  };
}

export async function createGoal(actor: Actor, input: z.infer<typeof goalInput>) {
  requireWriter(actor);
  if (!(await isPerson(actor.orgId, input.ownerId))) throw new Refused("Choose an owner from the team.");
  const id = crypto.randomUUID();
  await db.insert(goals).values({ ...input, id, orgId: actor.orgId, createdBy: actor.id });
  return { id };
}

export async function updateGoal(actor: Actor, { id, ...input }: z.infer<typeof updateGoalInput>) {
  requireWriter(actor);
  await loadGoal(actor, id);
  if (!(await isPerson(actor.orgId, input.ownerId))) throw new Refused("Choose an owner from the team.");
  await db
    .update(goals)
    .set({ ...input, updatedAt: new Date().toISOString() })
    .where(and(eq(goals.id, id), eq(goals.orgId, actor.orgId)));
  return { id };
}

/** The goal and its metrics go; its initiatives stay, unlinked. */
export async function deleteGoal(actor: Actor, id: string) {
  const goal = await loadGoal(actor, id);
  if (!actor.admin && goal.createdBy !== actor.id && goal.ownerId !== actor.id) {
    throw new Refused("Only the goal's creator, its owner or an admin can delete it.");
  }
  const metricIds = (
    await db.select({ id: metrics.id }).from(metrics).where(eq(metrics.goalId, id))
  ).map((m) => m.id);
  await db.batch([
    db
      .update(initiatives)
      .set({ goalId: null })
      .where(and(eq(initiatives.goalId, id), eq(initiatives.orgId, actor.orgId))),
    db.delete(metricResults).where(inArray(metricResults.metricId, metricIds.length ? metricIds : [""])),
    db.delete(metrics).where(eq(metrics.goalId, id)),
    db.delete(goals).where(and(eq(goals.id, id), eq(goals.orgId, actor.orgId))),
  ]);
  return { id };
}

export async function addMetric(actor: Actor, input: z.infer<typeof metricInput>) {
  requireWriter(actor);
  await loadGoal(actor, input.goalId);
  const id = crypto.randomUUID();
  await db.insert(metrics).values({ ...input, id });
  return { id };
}

async function loadMetric(actor: Actor, metricId: string) {
  const [metric] = await db.select().from(metrics).where(eq(metrics.id, metricId));
  if (!metric) notFound("metric");
  await loadGoal(actor, metric.goalId);
  return metric;
}

export async function deleteMetric(actor: Actor, metricId: string) {
  requireWriter(actor);
  await loadMetric(actor, metricId);
  await db.batch([
    db.delete(metricResults).where(eq(metricResults.metricId, metricId)),
    db.delete(metrics).where(eq(metrics.id, metricId)),
  ]);
  return { id: metricId };
}

/** One result per metric and period: recording a period again replaces it. */
export async function recordResult(actor: Actor, input: z.infer<typeof resultInput>) {
  requireWriter(actor);
  await loadMetric(actor, input.metricId);
  await db
    .insert(metricResults)
    .values({ ...input, id: crypto.randomUUID(), recordedBy: actor.id })
    .onConflictDoUpdate({
      target: [metricResults.metricId, metricResults.period],
      set: { target: input.target, actual: input.actual, recordedBy: actor.id },
    });
  return { ok: true };
}
