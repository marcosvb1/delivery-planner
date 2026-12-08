import { useState } from "react";
import { MarkdownText } from "@/client/components/MarkdownText";
import { Button } from "@/client/components/ui/button";
import { Input } from "@/client/components/ui/input";
import { Label } from "@/client/components/ui/label";
import { Textarea } from "@/client/components/ui/textarea";
import { useAction } from "@/client/lib/session";
import { saveBrief } from "@/serverFunctions/briefs";
import type { BriefData } from "./types";

export function BriefDocument({ data }: { data: BriefData }) {
  const { brief, can } = data;
  const [editing, setEditing] = useState<null | { title: string; body: string; base: number }>(null);
  const { run, pending } = useAction();

  if (editing) {
    return (
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          void run(async () => {
            await saveBrief({ data: { id: brief.id, baseVersion: editing.base, title: editing.title, body: editing.body } });
            setEditing(null);
          });
        }}
      >
        <div className="grid gap-1.5">
          <Label htmlFor="brief-edit-title">Title</Label>
          <Input id="brief-edit-title" value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} required />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="brief-edit-body">Brief (Markdown)</Label>
          <Textarea
            id="brief-edit-body"
            data-testid="brief-editor"
            className="min-h-96 font-mono text-sm"
            value={editing.body}
            onChange={(e) => setEditing({ ...editing, body: e.target.value })}
          />
        </div>
        <div className="flex gap-2">
          <Button type="submit" pending={pending}>
            Save version
          </Button>
          <Button type="button" variant="outline" onClick={() => setEditing(null)}>
            Cancel
          </Button>
        </div>
      </form>
    );
  }

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-border bg-card p-5" data-testid="brief-body">
        <MarkdownText body={brief.body} />
      </div>
      {can.write ? (
        <Button variant="outline" data-testid="edit-brief" onClick={() => setEditing({ title: brief.title, body: brief.body, base: brief.version })}>
          Edit
        </Button>
      ) : null}
    </div>
  );
}
