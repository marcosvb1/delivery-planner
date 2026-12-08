import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { briefs, goals, initiatives, plans } from "@/db/schema";
import { INITIATIVE_STATUSES, keysOf } from "@/lib/labels";
import { type Actor, isPerson, notFound, Refused, requireWriter } from "./actor";
import { loadGoal } from "./goals";
import { taskCountsForBriefs } from "./progress";

export const initiativeInput = z.object({
  title: z.string().trim().min(1, "Give the initiative a title").max(200),
  summary: z.string().max(5000).default(""),
  ownerId: z.string().min(1, "Choose an owner"),
  status: z.enum(keysOf(INITIATIVE_STATUSES)),
  goalId: z.string().nullable().default(null),
});
export const updateInitiativeInput = initiativeInput.extend({ id: z.string() });

export async function listInitiatives(actor: Actor) {
  const rows = await db
    .select({ initiative: initiatives, goalTitle: goals.title })
    .from(initiatives)
    .leftJoin(goals, eq(goals.id, initiatives.goalId))
    .where(eq(initiatives.orgId, actor.orgId))
    .orderBy(initiatives.createdAt);
  return rows.map((r) => ({ ...r.initiative, goalTitle: r.goalTitle }));
}

export async function loadInitiative(actor: Actor, id: string) {
  const [row] = await db
    .select()
    .from(initiatives)
    .where(and(eq(initiatives.id, id), eq(initiatives.orgId, actor.orgId)));
  return row ?? notFound("initiative");
}

export async function getInitiative(actor: Actor, id: string) {
  const initiative = await loadInitiative(actor, id);
  const goal = initiative.goalId
    ? ((await db.select().from(goals).where(eq(goals.id, initiative.goalId)))[0] ?? null)
    : null;
  const briefRows = await db
    .select({
      id: briefs.id,
      title: briefs.title,
      status: briefs.status,
      authorId: briefs.authorId,
      updatedAt: briefs.updatedAt,
      planId: plans.id,
    })
    .from(briefs)
    .leftJoin(plans, eq(plans.briefId, briefs.id))
    .where(and(eq(briefs.initiativeId, id), eq(briefs.orgId, actor.orgId)))
    .orderBy(briefs.createdAt);
  const counts = await taskCountsForBriefs(briefRows.map((b) => b.id));
  return {
    initiative,
    goal: goal ? { id: goal.id, title: goal.title } : null,
    briefs: briefRows.map((b) => ({ ...b, ...(counts.get(b.id) ?? { done: 0, total: 0 }) })),
  };
}

async function checkInput(actor: Actor, input: z.infer<typeof initiativeInput>) {
  if (input.goalId) await loadGoal(actor, input.goalId);
  if (!(await isPerson(actor.orgId, input.ownerId))) throw new Refused("Choose an owner from the team.");
}

export async function createInitiative(actor: Actor, input: z.infer<typeof initiativeInput>) {
  requireWriter(actor);
  await checkInput(actor, input);
  const id = crypto.randomUUID();
  await db.insert(initiatives).values({ ...input, id, orgId: actor.orgId, createdBy: actor.id });
  return { id };
}

export async function updateInitiative(actor: Actor, { id, ...input }: z.infer<typeof updateInitiativeInput>) {
  requireWriter(actor);
  await loadInitiative(actor, id);
  await checkInput(actor, input);
  await db
    .update(initiatives)
    .set(input)
    .where(and(eq(initiatives.id, id), eq(initiatives.orgId, actor.orgId)));
  return { id };
}

export async function deleteInitiative(actor: Actor, id: string) {
  const initiative = await loadInitiative(actor, id);
  if (!actor.admin && initiative.createdBy !== actor.id && initiative.ownerId !== actor.id) {
    throw new Refused("Only the initiative's creator, its owner or an admin can delete it.");
  }
  const [brief] = await db.select({ id: briefs.id }).from(briefs).where(eq(briefs.initiativeId, id)).limit(1);
  if (brief) throw new Refused("Delete this initiative's briefs first.");
  await db.delete(initiatives).where(and(eq(initiatives.id, id), eq(initiatives.orgId, actor.orgId)));
  return { id };
}
