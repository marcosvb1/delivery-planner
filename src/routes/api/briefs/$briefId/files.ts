import { createFileRoute } from "@tanstack/react-router";
import { addFileContext } from "@/server/briefs";
import { asMember } from "@/server/http";

// Uploads a file to a brief's context (multipart, field "file").
export const Route = createFileRoute("/api/briefs/$briefId/files")({
  server: {
    handlers: {
      POST: ({ request, params }: { request: Request; params: { briefId: string } }) =>
        asMember(request, async (actor) => {
          const form = await request.formData().catch(() => null);
          const file = form?.get("file");
          if (!(file instanceof File)) return Response.json({ error: "Choose a file." }, { status: 400 });
          return Response.json(await addFileContext(actor, params.briefId, file), { status: 201 });
        }),
    },
  },
});
