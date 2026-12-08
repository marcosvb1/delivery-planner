import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { z } from "zod";
import { db } from "@/db";
import { briefs, criteria, plans, tasks } from "@/db/schema";
import type { Handoff, HandoffTask } from "@/lib/handoff";
import { keysOf, TASK_STATUSES, type BriefStatus, type TaskStatus } from "@/lib/labels";
import { type Actor, isPerson, listPeople, notFound, Refused, requireWriter } from "./actor";
import { loadBrief } from "./briefs";

export const taskInput = z.object({
  planId: z.string(),
  parentId: z.string().nullable().default(null),
  title: z.string().trim().min(1, "Give the task a title").max(300),
  description: z.string().max(10_000).default(""),
  assigneeId: z.string().nullable().default(null),
});
export const updateTaskInput = z.object({
  id: z.string(),
  title: z.string().trim().min(1, "Give the task a title").max(300).optional(),
  description: z.string().max(10_000).optional(),
  assigneeId: z.string().nullable().optional(),
  status: z.enum(keysOf(TASK_STATUSES)).optional(),
});
export const moveInput = z.object({ id: z.string(), direction: z.enum(["up", "down"]) });
export const criterionInput = z.object({
  taskId: z.string(),
  text: z.string().trim().min(1, "Write the criterion").max(1000),
});
export const updateCriterionInput = z.object({
  id: z.string(),
  text: z.string().trim().min(1, "Write the criterion").max(1000).optional(),
  met: z.boolean().optional(),
});

async function loadPlan(actor: Actor, planId: string) {
  const [plan] = await db.select().from(plans).where(eq(plans.id, planId));
  if (!plan) notFound("plan");
  const brief = await loadBrief(actor, plan.briefId);
  return { plan, brief };
}

async function loadTask(actor: Actor, taskId: string) {
  const [task] = await db.select().from(tasks).where(eq(tasks.id, taskId));
  if (!task) notFound("task");
  const { plan, brief } = await loadPlan(actor, task.planId);
  return { task, plan, brief };
}

async function loadCriterion(actor: Actor, id: string) {
  const [row] = await db.select().from(criteria).where(eq(criteria.id, id));
  if (!row) notFound("criterion");
  await loadTask(actor, row.taskId);
  return row;
}

export async function getPlanByBrief(actor: Actor, briefId: string) {
  const brief = await loadBrief(actor, briefId);
  const [plan] = await db.select().from(plans).where(eq(plans.briefId, briefId));
  if (!plan) return { brief, plan: null, tasks: [] };
  const taskRows = await db
    .select()
    .from(tasks)
    .where(eq(tasks.planId, plan.id))
    .orderBy(asc(tasks.position), asc(tasks.createdAt));
  const criteriaRows = taskRows.length
    ? await db
        .select()
        .from(criteria)
        .where(inArray(criteria.taskId, taskRows.map((t) => t.id)))
        .orderBy(asc(criteria.position))
    : [];
  return {
    brief,
    plan,
    tasks: taskRows.map((t) => ({ ...t, criteria: criteriaRows.filter((c) => c.taskId === t.id) })),
  };
}

export async function createPlan(actor: Actor, briefId: string) {
  requireWriter(actor);
  const brief = await loadBrief(actor, briefId);
  const id = crypto.randomUUID();
  const [created] = await db
    .insert(plans)
    .values({ id, briefId, sourceVersion: brief.version, createdBy: actor.id })
    .onConflictDoNothing()
    .returning({ id: plans.id });
  if (!created) throw new Refused("This brief already has a plan.");
  return { id };
}

async function nextPosition(planId: string, parentId: string | null) {
  const [row] = await db
    .select({ max: sql<number | null>`max(${tasks.position})` })
    .from(tasks)
    .where(and(eq(tasks.planId, planId), parentId ? eq(tasks.parentId, parentId) : isNull(tasks.parentId)));
  return (row?.max ?? 0) + 1;
}

async function checkAssignee(actor: Actor, assigneeId: string | null | undefined) {
  if (assigneeId && !(await isPerson(actor.orgId, assigneeId))) throw new Refused("Choose an assignee from the team.");
}

export async function addTask(
  actor: Actor,
  input: z.infer<typeof taskInput>,
  acceptance: string[] = [],
) {
  requireWriter(actor);
  await loadPlan(actor, input.planId);
  if (input.parentId) {
    const { task: parent } = await loadTask(actor, input.parentId);
    if (parent.planId !== input.planId || parent.parentId) throw new Refused("Subtasks go under a top-level task.");
  }
  await checkAssignee(actor, input.assigneeId);
  const [counter] = await db
    .update(plans)
    .set({ nextKey: sql`${plans.nextKey} + 1` })
    .where(eq(plans.id, input.planId))
    .returning({ next: plans.nextKey });
  const key = `T-${counter!.next - 1}`;
  const id = crypto.randomUUID();
  const position = await nextPosition(input.planId, input.parentId);
  const criteriaRows = acceptance
    .map((text) => text.trim())
    .filter(Boolean)
    .map((text, i) => ({ id: crypto.randomUUID(), taskId: id, text: text.slice(0, 1000), position: i + 1 }));
  await db.batch([
    db.insert(tasks).values({ ...input, id, key, position }),
    ...criteriaRows.map((row) => db.insert(criteria).values(row)),
  ]);
  return { id, key };
}

export async function updateTask(actor: Actor, { id, ...change }: z.infer<typeof updateTaskInput>) {
  requireWriter(actor);
  const { plan } = await loadTask(actor, id);
  await checkAssignee(actor, change.assigneeId);
  await db.update(tasks).set(change).where(eq(tasks.id, id));
  if (change.status) await syncBriefStatus(plan.id, plan.briefId);
  return { ok: true };
}

/** All tasks done: the brief is done. Work started on an agreed brief: in delivery. */
async function syncBriefStatus(planId: string, briefId: string) {
  const rows = await db.select({ status: tasks.status }).from(tasks).where(eq(tasks.planId, planId));
  const [brief] = await db.select({ status: briefs.status }).from(briefs).where(eq(briefs.id, briefId));
  if (!brief) return;
  const allDone = rows.length > 0 && rows.every((r) => r.status === "done");
  const started = rows.some((r) => r.status !== "todo");
  let next: BriefStatus | null = null;
  if (allDone) next = "done";
  else if (brief.status === "done") next = "in_delivery";
  else if (brief.status === "agreed" && started) next = "in_delivery";
  if (next && next !== brief.status) {
    await db.update(briefs).set({ status: next }).where(eq(briefs.id, briefId));
  }
}

export async function moveTask(actor: Actor, input: z.infer<typeof moveInput>) {
  requireWriter(actor);
  const { task } = await loadTask(actor, input.id);
  const siblings = await db
    .select({ id: tasks.id, position: tasks.position })
    .from(tasks)
    .where(and(eq(tasks.planId, task.planId), task.parentId ? eq(tasks.parentId, task.parentId) : isNull(tasks.parentId)))
    .orderBy(asc(tasks.position), asc(tasks.createdAt));
  await swap(siblings, input, (id, position) => db.update(tasks).set({ position }).where(eq(tasks.id, id)));
  return { ok: true };
}

async function swap(
  rows: { id: string; position: number }[],
  input: { id: string; direction: "up" | "down" },
  write: (id: string, position: number) => BatchItem<"sqlite">,
) {
  const i = rows.findIndex((r) => r.id === input.id);
  const j = input.direction === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= rows.length) return;
  const order = rows.map((r) => r.id);
  [order[i], order[j]] = [order[j]!, order[i]!];
  await db.batch(order.map((id, index) => write(id, index + 1)) as [BatchItem<"sqlite">, ...BatchItem<"sqlite">[]]);
}

export async function deleteTask(actor: Actor, id: string) {
  requireWriter(actor);
  const { plan } = await loadTask(actor, id);
  const children = (await db.select({ id: tasks.id }).from(tasks).where(eq(tasks.parentId, id))).map((t) => t.id);
  const all = [id, ...children];
  await db.batch([
    db.delete(criteria).where(inArray(criteria.taskId, all)),
    db.delete(tasks).where(inArray(tasks.id, all)),
  ]);
  await syncBriefStatus(plan.id, plan.briefId);
  return { ok: true };
}

export async function addCriterion(actor: Actor, input: z.infer<typeof criterionInput>) {
  requireWriter(actor);
  await loadTask(actor, input.taskId);
  const [row] = await db
    .select({ max: sql<number | null>`max(${criteria.position})` })
    .from(criteria)
    .where(eq(criteria.taskId, input.taskId));
  const id = crypto.randomUUID();
  await db.insert(criteria).values({ id, taskId: input.taskId, text: input.text, position: (row?.max ?? 0) + 1 });
  return { id };
}

export async function updateCriterion(actor: Actor, { id, ...change }: z.infer<typeof updateCriterionInput>) {
  requireWriter(actor);
  await loadCriterion(actor, id);
  await db.update(criteria).set(change).where(eq(criteria.id, id));
  return { ok: true };
}

export async function moveCriterion(actor: Actor, input: z.infer<typeof moveInput>) {
  requireWriter(actor);
  const row = await loadCriterion(actor, input.id);
  const siblings = await db
    .select({ id: criteria.id, position: criteria.position })
    .from(criteria)
    .where(eq(criteria.taskId, row.taskId))
    .orderBy(asc(criteria.position));
  await swap(siblings, input, (id, position) => db.update(criteria).set({ position }).where(eq(criteria.id, id)));
  return { ok: true };
}

export async function deleteCriterion(actor: Actor, id: string) {
  requireWriter(actor);
  await loadCriterion(actor, id);
  await db.delete(criteria).where(eq(criteria.id, id));
  return { ok: true };
}

/** The brief and its plan for the export route and the copy button. */
export async function handoffFor(actor: Actor, briefId: string): Promise<Handoff> {
  const { brief, plan, tasks: rows } = await getPlanByBrief(actor, briefId);
  const people = new Map((await listPeople(actor.orgId)).map((p) => [p.id, p.email]));
  const toTask = (t: (typeof rows)[number]): HandoffTask => ({
    key: t.key,
    title: t.title,
    description: t.description,
    status: t.status as TaskStatus,
    assignee: t.assigneeId ? (people.get(t.assigneeId) ?? null) : null,
    criteria: t.criteria.map((c) => ({ text: c.text, met: c.met })),
    subtasks: rows.filter((s) => s.parentId === t.id).map(toTask),
  });
  return {
    id: brief.id,
    title: brief.title,
    status: brief.status as BriefStatus,
    version: brief.version,
    body: brief.body,
    plan: plan
      ? { sourceVersion: plan.sourceVersion, tasks: rows.filter((t) => !t.parentId).map(toTask) }
      : null,
  };
}
