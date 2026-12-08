import { useRouter } from "@tanstack/react-router";
import { FileIcon, Link2, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { LabeledField } from "@/client/components/Field";
import { FormDialog, text } from "@/client/components/FormDialog";
import { Button } from "@/client/components/ui/button";
import { Input } from "@/client/components/ui/input";
import { Textarea } from "@/client/components/ui/textarea";
import { useAction, usePeople, useSession } from "@/client/lib/session";
import { addUrlContext, removeContext } from "@/serverFunctions/briefs";
import type { BriefData } from "./types";

export function BriefContext({ data }: { data: BriefData }) {
  const { brief, context, can } = data;
  const { me } = useSession();
  const { nameOf } = usePeople();
  const { run } = useAction();
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  async function upload(file: File) {
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch(`/api/briefs/${brief.id}/files`, { method: "POST", body: form });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? "The upload didn't go through.");
      }
      await router.invalidate();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The upload didn't go through.");
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  return (
    <div className="space-y-3">
      {context.length ? (
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {context.map((item) => (
            <li key={item.id} className="flex items-start justify-between gap-3 px-4 py-3" data-testid="context-item">
              <div className="min-w-0 space-y-0.5">
                <a
                  href={item.kind === "url" ? item.url! : `/files/${item.id}`}
                  target={item.kind === "url" ? "_blank" : undefined}
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-2 font-medium hover:underline"
                >
                  {item.kind === "url" ? <Link2 className="size-4 shrink-0" /> : <FileIcon className="size-4 shrink-0" />}
                  <span className="truncate">{item.label}</span>
                </a>
                {item.notes ? <p className="text-sm text-muted-foreground">{item.notes}</p> : null}
                <p className="text-xs text-muted-foreground">
                  {nameOf(item.addedBy)}
                  {item.size ? ` · ${Math.max(1, Math.round(item.size / 1024))} KB` : ""}
                </p>
              </div>
              {me.admin || item.addedBy === me.id || brief.authorId === me.id ? (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Remove ${item.label}`}
                  onClick={() => void run(() => removeContext({ data: { id: item.id } }))}
                >
                  <Trash2 />
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {can.write ? (
        <div className="flex flex-wrap gap-2">
          <FormDialog
            title="Add a link"
            submitLabel="Add link"
            trigger={
              <Button variant="outline" size="sm" data-testid="add-link">
                <Link2 /> Add link
              </Button>
            }
            onSubmit={(values) =>
              run(() =>
                addUrlContext({
                  data: { briefId: brief.id, url: text(values, "url"), label: text(values, "label"), notes: text(values, "notes") },
                }),
              )
            }
          >
            <LabeledField id="context-url" label="URL">
              <Input id="context-url" name="url" type="url" required placeholder="https://" />
            </LabeledField>
            <LabeledField id="context-label" label="Label">
              <Input id="context-label" name="label" />
            </LabeledField>
            <LabeledField id="context-notes" label="Notes">
              <Textarea id="context-notes" name="notes" rows={3} />
            </LabeledField>
          </FormDialog>
          <Button variant="outline" size="sm" pending={uploading} onClick={() => fileInput.current?.click()}>
            <FileIcon /> Upload file
          </Button>
          <input
            ref={fileInput}
            type="file"
            className="hidden"
            data-testid="upload-file"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void upload(file);
            }}
          />
        </div>
      ) : null}
    </div>
  );
}
