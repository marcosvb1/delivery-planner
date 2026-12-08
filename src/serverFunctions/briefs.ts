import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import * as ai from "@/server/ai";
import * as briefs from "@/server/briefs";
import * as discussion from "@/server/discussion";
import { actorMiddleware } from "./middleware";

const id = z.object({ id: z.string() });

export const listBriefs = createServerFn().middleware([actorMiddleware]).handler(({ context: { actor } }) => briefs.listBriefs(actor));
export const getBrief = createServerFn().middleware([actorMiddleware])
  .validator((d: unknown) => id.parse(d))
  .handler(({ data, context: { actor } }) => briefs.getBrief(actor, data.id));
export const createBrief = createServerFn({ method: "POST" }).middleware([actorMiddleware])
  .validator((d: unknown) => briefs.createBriefInput.parse(d))
  .handler(({ data, context: { actor } }) => briefs.createBrief(actor, data));
export const saveBrief = createServerFn({ method: "POST" }).middleware([actorMiddleware])
  .validator((d: unknown) => briefs.saveBriefInput.parse(d))
  .handler(({ data, context: { actor } }) => briefs.saveBrief(actor, data));
export const setBriefStatus = createServerFn({ method: "POST" }).middleware([actorMiddleware])
  .validator((d: unknown) => briefs.statusInput.parse(d))
  .handler(({ data, context: { actor } }) => briefs.setBriefStatus(actor, data));
export const getVersion = createServerFn().middleware([actorMiddleware])
  .validator((d: unknown) => briefs.versionInput.parse(d))
  .handler(({ data, context: { actor } }) => briefs.getVersion(actor, data));
export const restoreVersion = createServerFn({ method: "POST" }).middleware([actorMiddleware])
  .validator((d: unknown) => briefs.versionInput.parse(d))
  .handler(({ data, context: { actor } }) => briefs.restoreVersion(actor, data));
export const deleteBrief = createServerFn({ method: "POST" }).middleware([actorMiddleware])
  .validator((d: unknown) => id.parse(d))
  .handler(({ data, context: { actor } }) => briefs.deleteBrief(actor, data.id));
export const addUrlContext = createServerFn({ method: "POST" }).middleware([actorMiddleware])
  .validator((d: unknown) => briefs.urlContextInput.parse(d))
  .handler(({ data, context: { actor } }) => briefs.addUrlContext(actor, data));
export const removeContext = createServerFn({ method: "POST" }).middleware([actorMiddleware])
  .validator((d: unknown) => id.parse(d))
  .handler(({ data, context: { actor } }) => briefs.removeContext(actor, data.id));

export const castVote = createServerFn({ method: "POST" }).middleware([actorMiddleware])
  .validator((d: unknown) => discussion.voteInput.parse(d))
  .handler(({ data, context: { actor } }) => discussion.castVote(actor, data));
export const raiseConcern = createServerFn({ method: "POST" }).middleware([actorMiddleware])
  .validator((d: unknown) => discussion.concernInput.parse(d))
  .handler(({ data, context: { actor } }) => discussion.raiseConcern(actor, data));
export const resolveConcern = createServerFn({ method: "POST" }).middleware([actorMiddleware])
  .validator((d: unknown) => id.parse(d))
  .handler(({ data, context: { actor } }) => discussion.resolveConcern(actor, data.id));
export const addComment = createServerFn({ method: "POST" }).middleware([actorMiddleware])
  .validator((d: unknown) => discussion.commentInput.parse(d))
  .handler(({ data, context: { actor } }) => discussion.addComment(actor, data));
export const editComment = createServerFn({ method: "POST" }).middleware([actorMiddleware])
  .validator((d: unknown) => discussion.editCommentInput.parse(d))
  .handler(({ data, context: { actor } }) => discussion.editComment(actor, data));
export const deleteComment = createServerFn({ method: "POST" }).middleware([actorMiddleware])
  .validator((d: unknown) => id.parse(d))
  .handler(({ data, context: { actor } }) => discussion.deleteComment(actor, data.id));
export const resolveBranch = createServerFn({ method: "POST" }).middleware([actorMiddleware])
  .validator((d: unknown) => discussion.resolveBranchInput.parse(d))
  .handler(({ data, context: { actor } }) => discussion.resolveBranch(actor, data));

export const draftBrief = createServerFn({ method: "POST" }).middleware([actorMiddleware])
  .validator((d: unknown) => ai.draftInput.parse(d))
  .handler(({ data, context: { actor } }) => ai.draftBrief(actor, data));
export const suggestEdit = createServerFn({ method: "POST" }).middleware([actorMiddleware])
  .validator((d: unknown) => ai.suggestInput.parse(d))
  .handler(({ data, context: { actor } }) => ai.suggestEdit(actor, data));
export const decideSuggestion = createServerFn({ method: "POST" }).middleware([actorMiddleware])
  .validator((d: unknown) => ai.decideInput.parse(d))
  .handler(({ data, context: { actor } }) => ai.decideSuggestion(actor, data));
export const generatePlan = createServerFn({ method: "POST" }).middleware([actorMiddleware])
  .validator((d: unknown) => z.object({ briefId: z.string() }).parse(d))
  .handler(({ data, context: { actor } }) => ai.generatePlan(actor, data.briefId));
