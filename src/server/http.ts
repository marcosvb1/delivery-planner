import { getEveryAppUser } from "@every-app/sdk/server";
import { env } from "cloudflare:workers";
import { type Actor, actorFor, Refused } from "./actor";

/** Runs `work` as the verified caller of a server route; refusals become 403 or 404. */
export async function asMember(request: Request, work: (actor: Actor) => Promise<Response>): Promise<Response> {
  const user = await getEveryAppUser(request, env);
  if (!user) return Response.json({ error: "Sign in through the Gateway." }, { status: 401 });
  try {
    return await work(await actorFor(user));
  } catch (error) {
    if (error instanceof Refused) {
      const status = error.message.includes("doesn't exist") ? 404 : 403;
      return Response.json({ error: error.message }, { status });
    }
    throw error;
  }
}
