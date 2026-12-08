import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import * as goals from "@/server/goals";
import * as initiatives from "@/server/initiatives";
import { actorMiddleware } from "./middleware";

const id = z.object({ id: z.string() });

export const listGoals = createServerFn().middleware([actorMiddleware])
  .validator((d: unknown) => goals.goalFilters.parse(d ?? {}))
  .handler(({ data, context: { actor } }) => goals.listGoals(actor, data));
export const getGoal = createServerFn().middleware([actorMiddleware])
  .validator((d: unknown) => id.parse(d))
  .handler(({ data, context: { actor } }) => goals.getGoal(actor, data.id));
export const createGoal = createServerFn({ method: "POST" }).middleware([actorMiddleware])
  .validator((d: unknown) => goals.goalInput.parse(d))
  .handler(({ data, context: { actor } }) => goals.createGoal(actor, data));
export const updateGoal = createServerFn({ method: "POST" }).middleware([actorMiddleware])
  .validator((d: unknown) => goals.updateGoalInput.parse(d))
  .handler(({ data, context: { actor } }) => goals.updateGoal(actor, data));
export const deleteGoal = createServerFn({ method: "POST" }).middleware([actorMiddleware])
  .validator((d: unknown) => id.parse(d))
  .handler(({ data, context: { actor } }) => goals.deleteGoal(actor, data.id));
export const addMetric = createServerFn({ method: "POST" }).middleware([actorMiddleware])
  .validator((d: unknown) => goals.metricInput.parse(d))
  .handler(({ data, context: { actor } }) => goals.addMetric(actor, data));
export const deleteMetric = createServerFn({ method: "POST" }).middleware([actorMiddleware])
  .validator((d: unknown) => id.parse(d))
  .handler(({ data, context: { actor } }) => goals.deleteMetric(actor, data.id));
export const recordResult = createServerFn({ method: "POST" }).middleware([actorMiddleware])
  .validator((d: unknown) => goals.resultInput.parse(d))
  .handler(({ data, context: { actor } }) => goals.recordResult(actor, data));

export const listInitiatives = createServerFn().middleware([actorMiddleware]).handler(({ context: { actor } }) => initiatives.listInitiatives(actor));
export const getInitiative = createServerFn().middleware([actorMiddleware])
  .validator((d: unknown) => id.parse(d))
  .handler(({ data, context: { actor } }) => initiatives.getInitiative(actor, data.id));
export const createInitiative = createServerFn({ method: "POST" }).middleware([actorMiddleware])
  .validator((d: unknown) => initiatives.initiativeInput.parse(d))
  .handler(({ data, context: { actor } }) => initiatives.createInitiative(actor, data));
export const updateInitiative = createServerFn({ method: "POST" }).middleware([actorMiddleware])
  .validator((d: unknown) => initiatives.updateInitiativeInput.parse(d))
  .handler(({ data, context: { actor } }) => initiatives.updateInitiative(actor, data));
export const deleteInitiative = createServerFn({ method: "POST" }).middleware([actorMiddleware])
  .validator((d: unknown) => id.parse(d))
  .handler(({ data, context: { actor } }) => initiatives.deleteInitiative(actor, data.id));
