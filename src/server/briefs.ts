import { env } from "cloudflare:workers";
import { and, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  briefContext,
  briefs,
  briefVersions,
  comments,
  concerns,
  criteria,
  initiatives,
  plans,
  suggestions,
  tasks,
  votes,
} from "@/db/schema";
import { BRIEF_STATUSES, briefTemplate, keysOf } from "@/lib/labels";
import { type Actor, notFound, Refused, requireWriter } from "./actor";
import { loadInitiative } from "./initiatives";
import { taskCountsForBriefs } from "./progress";

export const MAX_FILE_BYTES = 20 * 1024 * 1024;

export const createBriefInput = z.object({
  initiativeId: z.string().min(1, "Choose an initiative"),
  title: z.string().trim().min(1, "Give the brief a title").max(200),
});
export const saveBriefInput = z.object({
  id: z.string(),
  baseVersion: z.number().int().min(1),
  title: z.string().trim().min(1, "Give the brief a title").max(200),
  body: z.string().max(200_000),
});
export const statusInput = z.object({
  id: z.string(),
  status: z.enum(keysOf(BRIEF_STATUSES)),
});
export const versionInput = z.object({ id: z.string(), version: z.number().int().min(1) });
export const urlContextInput = z.object({
  briefId: z.string(),
  url: z.string().trim().url("Enter a full address, starting with https://").refine((u) => /^https?:\/\//i.test(u), "Use an http or https address"),
  label: z.string().trim().max(200).default(""),
  notes: z.string().max(5000).default(""),
});

export const CONFLICT =
  "Someone saved this brief after you opened it. Copy your changes, reload, and save again.";

export async function listBriefs(actor: Actor) {
  const rows = await db
    .select({
      id: briefs.id,
      title: briefs.title,
      status: briefs.status,
      authorId: briefs.authorId,
      version: briefs.version,
      updatedAt: briefs.updatedAt,
      initiativeId: briefs.initiativeId,
      initiativeTitle: initiatives.title,
    })
    .from(briefs)
    .innerJoin(initiatives, eq(initiatives.id, briefs.initiativeId))
    .where(eq(briefs.orgId, actor.orgId))
    .orderBy(desc(briefs.updatedAt));
  const counts = await taskCountsForBriefs(rows.map((r) => r.id));
  return rows.map((r) => ({ ...r, ...(counts.get(r.id) ?? { done: 0, total: 0 }) }));
}

export async function loadBrief(actor: Actor, id: string) {
  const [brief] = await db
    .select()
    .from(briefs)
    .where(and(eq(briefs.id, id), eq(briefs.orgId, actor.orgId)));
  return brief ?? notFound("brief");
}

export function isAuthorOrAdmin(actor: Actor, brief: { authorId: string }) {
  return actor.admin || brief.authorId === actor.id;
}

export async function getBrief(actor: Actor, id: string) {
  const brief = await loadBrief(actor, id);
  const [initiative] = await db
    .select({ id: initiatives.id, title: initiatives.title })
    .from(initiatives)
    .where(eq(initiatives.id, brief.initiativeId));
  const [versions, context, voteRows, concernRows, commentRows, pending, planRows] = await Promise.all([
    db
      .select({ version: briefVersions.version, savedBy: briefVersions.savedBy, savedAt: briefVersions.savedAt, note: briefVersions.note })
      .from(briefVersions)
      .where(eq(briefVersions.briefId, id))
      .orderBy(desc(briefVersions.version)),
    db.select().from(briefContext).where(eq(briefContext.briefId, id)).orderBy(briefContext.createdAt),
    db.select().from(votes).where(eq(votes.briefId, id)).orderBy(votes.updatedAt),
    db.select().from(concerns).where(eq(concerns.briefId, id)).orderBy(concerns.createdAt),
    db.select().from(comments).where(eq(comments.briefId, id)).orderBy(comments.createdAt),
    db
      .select()
      .from(suggestions)
      .where(and(eq(suggestions.briefId, id), eq(suggestions.status, "pending")))
      .orderBy(suggestions.createdAt),
    db.select().from(plans).where(eq(plans.briefId, id)),
  ]);
  const counts = await taskCountsForBriefs([id]);
  const plan = planRows[0];
  return {
    brief,
    initiative: initiative ?? null,
    versions,
    context: context.map(({ objectKey: _k, ...c }) => c),
    votes: voteRows,
    concerns: concernRows,
    comments: commentRows,
    suggestions: pending,
    plan: plan ? { id: plan.id, sourceVersion: plan.sourceVersion, ...(counts.get(id) ?? { done: 0, total: 0 }) } : null,
    can: {
      write: actor.canWrite,
      manage: isAuthorOrAdmin(actor, brief),
    },
  };
}

export async function createBrief(actor: Actor, input: z.infer<typeof createBriefInput>) {
  requireWriter(actor);
  await loadInitiative(actor, input.initiativeId);
  const id = crypto.randomUUID();
  const body = briefTemplate();
  await db.batch([
    db.insert(briefs).values({ id, orgId: actor.orgId, initiativeId: input.initiativeId, title: input.title, body, authorId: actor.id }),
    db.insert(briefVersions).values({ briefId: id, version: 1, title: input.title, body, savedBy: actor.id }),
  ]);
  return { id };
}

/**
 * Writes a new version on top of `baseVersion`. Both statements run in one
 * batch: when another save got there first, version `baseVersion + 1`
 * already exists, the insert collides and nothing is written.
 */
export async function writeVersion(
  actor: Actor,
  id: string,
  baseVersion: number,
  title: string,
  body: string,
  note: string | null = null,
): Promise<{ version: number }> {
  const next = baseVersion + 1;
  try {
    const [updated] = await db.batch([
      db
        .update(briefs)
        .set({ title, body, version: next, updatedAt: new Date().toISOString() })
        .where(and(eq(briefs.id, id), eq(briefs.orgId, actor.orgId), eq(briefs.version, baseVersion)))
        .returning({ id: briefs.id }),
      db.insert(briefVersions).values({ briefId: id, version: next, title, body, savedBy: actor.id, note }),
    ]);
    if (!updated.length) throw new Refused(CONFLICT);
  } catch (error) {
    if (error instanceof Refused) throw error;
    throw new Refused(CONFLICT);
  }
  return { version: next };
}

export async function saveBrief(actor: Actor, input: z.infer<typeof saveBriefInput>) {
  requireWriter(actor);
  const brief = await loadBrief(actor, input.id);
  if (brief.version !== input.baseVersion) throw new Refused(CONFLICT);
  return writeVersion(actor, input.id, input.baseVersion, input.title, input.body);
}

export async function setBriefStatus(actor: Actor, input: z.infer<typeof statusInput>) {
  requireWriter(actor);
  await loadBrief(actor, input.id);
  if (input.status === "done") throw new Refused("A brief is done when every task in its plan is done.");
  await db
    .update(briefs)
    .set({ status: input.status })
    .where(and(eq(briefs.id, input.id), eq(briefs.orgId, actor.orgId)));
  return { ok: true };
}

export async function getVersion(actor: Actor, input: z.infer<typeof versionInput>) {
  await loadBrief(actor, input.id);
  const [row] = await db
    .select()
    .from(briefVersions)
    .where(and(eq(briefVersions.briefId, input.id), eq(briefVersions.version, input.version)));
  return row ?? notFound("version");
}

export async function restoreVersion(actor: Actor, input: z.infer<typeof versionInput>) {
  const brief = await loadBrief(actor, input.id);
  if (!isAuthorOrAdmin(actor, brief)) throw new Refused("Only the brief's author or an admin can restore a version.");
  const old = await getVersion(actor, input);
  return writeVersion(actor, brief.id, brief.version, old.title, old.body, `Restored version ${old.version}`);
}

export async function deleteBrief(actor: Actor, id: string) {
  const brief = await loadBrief(actor, id);
  if (!isAuthorOrAdmin(actor, brief)) throw new Refused("Only the brief's author or an admin can delete it.");
  const files = await db
    .select({ key: briefContext.objectKey })
    .from(briefContext)
    .where(eq(briefContext.briefId, id));
  const [plan] = await db.select({ id: plans.id }).from(plans).where(eq(plans.briefId, id));
  const taskIds = plan
    ? (await db.select({ id: tasks.id }).from(tasks).where(eq(tasks.planId, plan.id))).map((t) => t.id)
    : [];
  await db.batch([
    db.delete(criteria).where(inArray(criteria.taskId, taskIds.length ? taskIds : [""])),
    db.delete(tasks).where(eq(tasks.planId, plan?.id ?? "")),
    db.delete(plans).where(eq(plans.briefId, id)),
    db.delete(suggestions).where(eq(suggestions.briefId, id)),
    db.delete(comments).where(eq(comments.briefId, id)),
    db.delete(concerns).where(eq(concerns.briefId, id)),
    db.delete(votes).where(eq(votes.briefId, id)),
    db.delete(briefContext).where(eq(briefContext.briefId, id)),
    db.delete(briefVersions).where(eq(briefVersions.briefId, id)),
    db.delete(briefs).where(and(eq(briefs.id, id), eq(briefs.orgId, actor.orgId))),
  ]);
  const keys = files.map((f) => f.key).filter((k): k is string => !!k);
  if (keys.length) await env.files.delete(keys);
  return { initiativeId: brief.initiativeId };
}

export async function addUrlContext(actor: Actor, input: z.infer<typeof urlContextInput>) {
  requireWriter(actor);
  await loadBrief(actor, input.briefId);
  const id = crypto.randomUUID();
  await db.insert(briefContext).values({
    id,
    briefId: input.briefId,
    kind: "url",
    label: input.label || new URL(input.url).hostname,
    url: input.url,
    notes: input.notes,
    addedBy: actor.id,
  });
  return { id };
}

export async function addFileContext(actor: Actor, briefId: string, file: File) {
  requireWriter(actor);
  await loadBrief(actor, briefId);
  if (file.size === 0) throw new Refused("That file is empty.");
  if (file.size > MAX_FILE_BYTES) throw new Refused("Files can be up to 20 MB.");
  const id = crypto.randomUUID();
  const key = `briefs/${briefId}/${id}`;
  const contentType = file.type || "application/octet-stream";
  await env.files.put(key, file.stream(), { httpMetadata: { contentType } });
  await db.insert(briefContext).values({
    id,
    briefId,
    kind: "file",
    label: file.name.slice(0, 200) || "file",
    objectKey: key,
    contentType,
    size: file.size,
    addedBy: actor.id,
  });
  return { id };
}

async function loadContext(actor: Actor, contextId: string) {
  const [row] = await db.select().from(briefContext).where(eq(briefContext.id, contextId));
  if (!row) notFound("attachment");
  const brief = await loadBrief(actor, row.briefId);
  return { row, brief };
}

export async function openFileContext(actor: Actor, contextId: string) {
  const { row } = await loadContext(actor, contextId);
  if (row.kind !== "file" || !row.objectKey) notFound("file");
  const object = await env.files.get(row.objectKey);
  if (!object) notFound("file");
  return { row, object };
}

export async function removeContext(actor: Actor, contextId: string) {
  const { row, brief } = await loadContext(actor, contextId);
  if (!actor.admin && row.addedBy !== actor.id && brief.authorId !== actor.id) {
    throw new Refused("Only whoever added it, the brief's author or an admin can remove this.");
  }
  await db.delete(briefContext).where(eq(briefContext.id, contextId));
  if (row.objectKey) await env.files.delete(row.objectKey);
  return { ok: true };
}
