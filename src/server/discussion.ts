import { and, eq, isNull, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { comments, concerns, votes } from "@/db/schema";
import { type Actor, listPeople, notFound, Refused, requireWriter } from "./actor";
import { isAuthorOrAdmin, loadBrief } from "./briefs";

export const voteInput = z.object({
  briefId: z.string(),
  ready: z.boolean(),
  note: z.string().max(2000).default(""),
});
export const concernInput = z.object({
  briefId: z.string(),
  body: z.string().trim().min(1, "Describe the concern").max(2000),
});
export const commentInput = z.object({
  briefId: z.string(),
  body: z.string().trim().min(1, "Write a comment").max(5000),
  parentId: z.string().nullable().default(null),
});
export const editCommentInput = z.object({
  id: z.string(),
  body: z.string().trim().min(1, "Write a comment").max(5000),
});
export const resolveBranchInput = z.object({
  id: z.string(),
  summary: z.string().trim().min(1, "Write a summary").max(2000),
});

export async function castVote(actor: Actor, input: z.infer<typeof voteInput>) {
  requireWriter(actor);
  await loadBrief(actor, input.briefId);
  await db
    .insert(votes)
    .values({ briefId: input.briefId, userId: actor.id, ready: input.ready, note: input.note })
    .onConflictDoUpdate({
      target: [votes.briefId, votes.userId],
      set: { ready: input.ready, note: input.note, updatedAt: new Date().toISOString() },
    });
  return { ok: true };
}

export async function raiseConcern(actor: Actor, input: z.infer<typeof concernInput>) {
  await loadBrief(actor, input.briefId);
  const id = crypto.randomUUID();
  await db.insert(concerns).values({ id, briefId: input.briefId, body: input.body, raisedBy: actor.id });
  return { id };
}

export async function resolveConcern(actor: Actor, id: string) {
  const [concern] = await db.select().from(concerns).where(eq(concerns.id, id));
  if (!concern) notFound("concern");
  const brief = await loadBrief(actor, concern.briefId);
  if (concern.raisedBy !== actor.id && !isAuthorOrAdmin(actor, brief)) {
    throw new Refused("Only whoever raised it, the brief's author or an admin can resolve this.");
  }
  await db
    .update(concerns)
    .set({ resolvedBy: actor.id, resolvedAt: new Date().toISOString() })
    .where(and(eq(concerns.id, id), isNull(concerns.resolvedAt)));
  return { ok: true };
}

/** Ids of the people a comment names as @name or @email. */
async function mentionsIn(orgId: string, body: string): Promise<string[]> {
  const tokens = new Set(
    [...body.matchAll(/@([\w.+-]+(?:@[\w-]+(?:\.[\w-]+)+)?)/g)].map((m) => m[1]!.toLowerCase().replace(/\.$/, "")),
  );
  if (!tokens.size) return [];
  const people = await listPeople(orgId);
  return people
    .filter((p) => tokens.has(p.email.toLowerCase()) || tokens.has(p.name.toLowerCase()))
    .map((p) => p.id);
}

async function loadComment(actor: Actor, id: string) {
  const [comment] = await db.select().from(comments).where(eq(comments.id, id));
  if (!comment) notFound("comment");
  const brief = await loadBrief(actor, comment.briefId);
  return { comment, brief };
}

export async function addComment(actor: Actor, input: z.infer<typeof commentInput>) {
  await loadBrief(actor, input.briefId);
  if (input.parentId) {
    const { comment: parent } = await loadComment(actor, input.parentId);
    if (parent.briefId !== input.briefId || parent.parentId) throw new Refused("Reply to a comment in the main thread.");
    if (parent.resolvedAt) throw new Refused("This branch is resolved.");
  }
  const id = crypto.randomUUID();
  await db.insert(comments).values({
    id,
    briefId: input.briefId,
    parentId: input.parentId,
    authorId: actor.id,
    body: input.body,
    mentions: await mentionsIn(actor.orgId, input.body),
  });
  return { id };
}

export async function editComment(actor: Actor, input: z.infer<typeof editCommentInput>) {
  const { comment } = await loadComment(actor, input.id);
  if (comment.authorId !== actor.id) throw new Refused("You can only edit your own comments.");
  await db
    .update(comments)
    .set({ body: input.body, mentions: await mentionsIn(actor.orgId, input.body), editedAt: new Date().toISOString() })
    .where(and(eq(comments.id, input.id), eq(comments.authorId, actor.id)));
  return { ok: true };
}

export async function deleteComment(actor: Actor, id: string) {
  const { comment } = await loadComment(actor, id);
  if (comment.authorId !== actor.id && !actor.admin) throw new Refused("You can only delete your own comments.");
  await db.delete(comments).where(or(eq(comments.id, id), eq(comments.parentId, id)));
  return { ok: true };
}

/** Closes a branch and posts its summary to the main thread. */
export async function resolveBranch(actor: Actor, input: z.infer<typeof resolveBranchInput>) {
  const { comment } = await loadComment(actor, input.id);
  if (comment.parentId || comment.summaryOf) throw new Refused("Only a branch can be resolved.");
  if (comment.resolvedAt) throw new Refused("This branch is already resolved.");
  await db.batch([
    db.update(comments).set({ resolvedAt: new Date().toISOString() }).where(eq(comments.id, comment.id)),
    db.insert(comments).values({
      id: crypto.randomUUID(),
      briefId: comment.briefId,
      summaryOf: comment.id,
      authorId: actor.id,
      body: input.summary,
      mentions: await mentionsIn(actor.orgId, input.summary),
    }),
  ]);
  return { ok: true };
}
