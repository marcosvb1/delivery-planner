import { createFileRoute } from "@tanstack/react-router";
import { asMember } from "@/server/http";
import { openFileContext } from "@/server/briefs";

// A brief's uploaded file, after the same access check as the brief.
export const Route = createFileRoute("/files/$contextId")({
  server: {
    handlers: {
      GET: ({ request, params }: { request: Request; params: { contextId: string } }) =>
        asMember(request, async (actor) => {
          const { row, object } = await openFileContext(actor, params.contextId);
          const name = row.label.replace(/["\\\r\n]/g, "_");
          return new Response(object.body, {
            headers: {
              "content-type": row.contentType ?? "application/octet-stream",
              "content-disposition": `attachment; filename="${name}"`,
              "x-content-type-options": "nosniff",
            },
          });
        }),
    },
  },
});
