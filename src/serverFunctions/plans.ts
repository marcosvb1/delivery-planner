import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { handoffMarkdown } from "@/lib/handoff";
import * as plans from "@/server/plans";
import { actorMiddleware } from "./middleware";

const id = z.object({ id: z.string() });

export const getPlan = createServerFn().middleware([actorMiddleware])
  .validator((d: unknown) => z.object({ briefId: z.string() }).parse(d))
  .handler(async ({ data, context: { actor } }) => {
    const result = await plans.getPlanByBrief(actor, data.briefId);
    return { ...result, markdown: handoffMarkdown(await plans.handoffFor(actor, data.briefId)) };
  });
export const createPlan = createServerFn({ method: "POST" }).middleware([actorMiddleware])
  .validator((d: unknown) => z.object({ briefId: z.string() }).parse(d))
  .handler(({ data, context: { actor } }) => plans.createPlan(actor, data.briefId));
export const addTask = createServerFn({ method: "POST" }).middleware([actorMiddleware])
  .validator((d: unknown) => plans.taskInput.parse(d))
  .handler(({ data, context: { actor } }) => plans.addTask(actor, data));
export const updateTask = createServerFn({ method: "POST" }).middleware([actorMiddleware])
  .validator((d: unknown) => plans.updateTaskInput.parse(d))
  .handler(({ data, context: { actor } }) => plans.updateTask(actor, data));
export const moveTask = createServerFn({ method: "POST" }).middleware([actorMiddleware])
  .validator((d: unknown) => plans.moveInput.parse(d))
  .handler(({ data, context: { actor } }) => plans.moveTask(actor, data));
export const deleteTask = createServerFn({ method: "POST" }).middleware([actorMiddleware])
  .validator((d: unknown) => id.parse(d))
  .handler(({ data, context: { actor } }) => plans.deleteTask(actor, data.id));
export const addCriterion = createServerFn({ method: "POST" }).middleware([actorMiddleware])
  .validator((d: unknown) => plans.criterionInput.parse(d))
  .handler(({ data, context: { actor } }) => plans.addCriterion(actor, data));
export const updateCriterion = createServerFn({ method: "POST" }).middleware([actorMiddleware])
  .validator((d: unknown) => plans.updateCriterionInput.parse(d))
  .handler(({ data, context: { actor } }) => plans.updateCriterion(actor, data));
export const moveCriterion = createServerFn({ method: "POST" }).middleware([actorMiddleware])
  .validator((d: unknown) => plans.moveInput.parse(d))
  .handler(({ data, context: { actor } }) => plans.moveCriterion(actor, data));
export const deleteCriterion = createServerFn({ method: "POST" }).middleware([actorMiddleware])
  .validator((d: unknown) => id.parse(d))
  .handler(({ data, context: { actor } }) => plans.deleteCriterion(actor, data.id));
