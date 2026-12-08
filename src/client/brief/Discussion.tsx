import { useState, type ReactNode } from "react";
import { LabeledField } from "@/client/components/Field";
import { FormDialog, text } from "@/client/components/FormDialog";
import { Badge } from "@/client/components/ui/badge";
import { Button } from "@/client/components/ui/button";
import { Textarea } from "@/client/components/ui/textarea";
import { formatDateTime, useAction, usePeople, useSession, type Person } from "@/client/lib/session";
import { addComment, deleteComment, editComment, resolveBranch } from "@/serverFunctions/briefs";
import type { BriefData } from "./types";

type Comment = BriefData["comments"][number];

/** The comment's text with each @mention of a teammate highlighted. */
function withMentions(body: string, people: Person[]): ReactNode[] {
  const parts = body.split(/(@[\w.+-]+(?:@[\w-]+(?:\.[\w-]+)+)?)/g);
  return parts.map((part, i) => {
    if (!part.startsWith("@")) return part;
    const token = part.slice(1).toLowerCase().replace(/\.$/, "");
    const person = people.find((p) => p.email.toLowerCase() === token || p.name.toLowerCase() === token);
    if (!person) return part;
    return (
      <span key={i} className="rounded bg-primary/10 px-1 font-medium text-primary" data-testid="mention" title={person.email}>
        @{person.name}
      </span>
    );
  });
}

export function Discussion({ data }: { data: BriefData }) {
  const { brief, comments } = data;
  const { run } = useAction();
  const [body, setBody] = useState("");
  const main = comments.filter((c) => !c.parentId);
  return (
    <div className="space-y-4">
      {main.length ? (
        <ul className="space-y-3">
          {main.map((c) => (
            <Thread key={c.id} comment={c} replies={comments.filter((r) => r.parentId === c.id)} briefId={brief.id} all={comments} />
          ))}
        </ul>
      ) : null}
      <form
        className="space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          void run(async () => {
            await addComment({ data: { briefId: brief.id, body, parentId: null } });
            setBody("");
          });
        }}
      >
        <Textarea aria-label="Comment" placeholder="Write a comment. Mention someone with @name." rows={2} value={body} onChange={(e) => setBody(e.target.value)} />
        <Button type="submit" disabled={!body.trim()}>
          Comment
        </Button>
      </form>
    </div>
  );
}

function Thread({ comment, replies, briefId, all }: { comment: Comment; replies: Comment[]; briefId: string; all: Comment[] }) {
  const { run } = useAction();
  const [replying, setReplying] = useState(false);
  const [reply, setReply] = useState("");
  const summaryOf = comment.summaryOf ? all.find((c) => c.id === comment.summaryOf) : null;
  return (
    <li className="space-y-2 rounded-xl border border-border bg-card p-4" data-testid="comment-thread">
      {comment.summaryOf ? (
        <Badge variant="soft">Branch resolved{summaryOf ? `: “${summaryOf.body.slice(0, 40)}${summaryOf.body.length > 40 ? "…" : ""}”` : ""}</Badge>
      ) : null}
      <CommentView comment={comment} />
      {replies.length ? (
        <ul className="space-y-2 border-l-2 border-border pl-4" data-testid="branch">
          {replies.map((r) => (
            <li key={r.id}>
              <CommentView comment={r} />
            </li>
          ))}
        </ul>
      ) : null}
      {!comment.summaryOf && !comment.resolvedAt ? (
        <div className="flex flex-wrap gap-2">
          <Button size="xs" variant="ghost" onClick={() => setReplying((v) => !v)}>
            Reply
          </Button>
          {replies.length ? (
            <FormDialog
              title="Resolve this branch"
              submitLabel="Resolve"
              trigger={
                <Button size="xs" variant="ghost">
                  Resolve branch
                </Button>
              }
              onSubmit={(values) => run(() => resolveBranch({ data: { id: comment.id, summary: text(values, "summary") } }))}
            >
              <LabeledField id={`summary-${comment.id}`} label="Summary">
                <Textarea id={`summary-${comment.id}`} name="summary" rows={3} required />
              </LabeledField>
            </FormDialog>
          ) : null}
        </div>
      ) : comment.resolvedAt ? (
        <p className="text-xs text-muted-foreground">Resolved</p>
      ) : null}
      {replying ? (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              await addComment({ data: { briefId, body: reply, parentId: comment.id } });
              setReply("");
              setReplying(false);
            });
          }}
        >
          <Textarea aria-label="Reply" rows={2} value={reply} onChange={(e) => setReply(e.target.value)} />
          <Button type="submit" size="sm" disabled={!reply.trim()}>
            Reply
          </Button>
        </form>
      ) : null}
    </li>
  );
}

function CommentView({ comment }: { comment: Comment }) {
  const { me } = useSession();
  const { people, nameOf } = usePeople();
  const { run } = useAction();
  const [editing, setEditing] = useState<string | null>(null);
  const mine = comment.authorId === me.id;
  return (
    <div className="space-y-1" data-testid="comment">
      <p className="text-xs text-muted-foreground">
        <span className="font-medium text-foreground">{nameOf(comment.authorId)}</span> · {formatDateTime(comment.createdAt)}
        {comment.editedAt ? " · edited" : ""}
      </p>
      {editing !== null ? (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              await editComment({ data: { id: comment.id, body: editing } });
              setEditing(null);
            });
          }}
        >
          <Textarea aria-label="Edit comment" rows={2} value={editing} onChange={(e) => setEditing(e.target.value)} />
          <div className="flex gap-2">
            <Button type="submit" size="sm">
              Save
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <p className="text-sm whitespace-pre-wrap" data-testid="comment-body">
          {withMentions(comment.body, people)}
        </p>
      )}
      {editing === null && (mine || me.admin) ? (
        <div className="flex gap-1">
          {mine ? (
            <Button size="xs" variant="ghost" onClick={() => setEditing(comment.body)}>
              Edit
            </Button>
          ) : null}
          <Button size="xs" variant="ghost" onClick={() => void run(() => deleteComment({ data: { id: comment.id } }))}>
            Delete
          </Button>
        </div>
      ) : null}
    </div>
  );
}
