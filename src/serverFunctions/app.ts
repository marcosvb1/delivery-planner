import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { listPeople, setRole } from "@/server/actor";
import { aiAvailable } from "@/server/ai";
import { actorMiddleware } from "./middleware";


/** Who is asking, the people they can pick, and whether the AI controls show. */
export const getSession = createServerFn().middleware([actorMiddleware]).handler(async ({ context: { actor } }) => ({
  me: { id: actor.id, email: actor.email, role: actor.role, admin: actor.admin, canWrite: actor.canWrite },
  people: await listPeople(actor.orgId),
}));

export const getAiAvailable = createServerFn().middleware([actorMiddleware]).handler(async () => ({ ai: await aiAvailable() }));

export const updateRole = createServerFn({ method: "POST" }).middleware([actorMiddleware])
  .validator((d: unknown) => z.object({ userId: z.string(), role: z.enum(["creator", "reviewer"]) }).parse(d))
  .handler(({ data, context: { actor } }) => setRole(actor, data));
