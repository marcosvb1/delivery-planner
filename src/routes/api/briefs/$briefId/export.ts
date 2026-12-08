import { createFileRoute } from "@tanstack/react-router";
import { handoffMarkdown } from "@/lib/handoff";
import { asMember } from "@/server/http";
import { handoffFor } from "@/server/plans";

// The brief and its plan for coding agents: Markdown by default, JSON with
// ?format=json. Private like every route: a member's browser or a Gateway
// personal access token.
export const Route = createFileRoute("/api/briefs/$briefId/export")({
  server: {
    handlers: {
      GET: ({ request, params }: { request: Request; params: { briefId: string } }) =>
        asMember(request, async (actor) => {
          const handoff = await handoffFor(actor, params.briefId);
          const format = new URL(request.url).searchParams.get("format");
          if (format === "json") return Response.json(handoff);
          return new Response(handoffMarkdown(handoff), {
            headers: { "content-type": "text/markdown; charset=utf-8" },
          });
        }),
    },
  },
});
