import { Check, X } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/client/components/ui/badge";
import { Button } from "@/client/components/ui/button";
import { Input } from "@/client/components/ui/input";
import { Textarea } from "@/client/components/ui/textarea";
import { formatDateTime, useAction, usePeople, useSession } from "@/client/lib/session";
import { castVote, raiseConcern, resolveConcern } from "@/serverFunctions/briefs";
import type { BriefData } from "./types";

export function Readiness({ data }: { data: BriefData }) {
  const { brief, votes, can } = data;
  const { me } = useSession();
  const { nameOf } = usePeople();
  const { run } = useAction();
  const mine = votes.find((v) => v.userId === me.id);
  const [note, setNote] = useState(mine?.note ?? "");
  const ready = votes.filter((v) => v.ready).length;

  return (
    <div className="space-y-3">
      <p className="text-sm" data-testid="vote-tally">
        {ready} ready · {votes.length - ready} not ready
      </p>
      {votes.length ? (
        <ul className="space-y-2">
          {votes.map((v) => (
            <li key={v.userId} className="flex flex-wrap items-center gap-2 text-sm" data-testid="vote">
              <Badge variant={v.ready ? "success" : "destructive"}>{v.ready ? "Ready" : "Not ready"}</Badge>
              <span className="font-medium">{nameOf(v.userId)}</span>
              {v.note ? <span className="text-muted-foreground">{v.note}</span> : null}
            </li>
          ))}
        </ul>
      ) : null}
      {can.write ? (
        <div className="flex flex-wrap items-center gap-2">
          <Input aria-label="Vote note" placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} className="max-w-xs" />
          <Button
            variant={mine?.ready === true ? "default" : "outline"}
            size="sm"
            onClick={() => void run(() => castVote({ data: { briefId: brief.id, ready: true, note } }))}
          >
            <Check /> Ready
          </Button>
          <Button
            variant={mine?.ready === false ? "default" : "outline"}
            size="sm"
            onClick={() => void run(() => castVote({ data: { briefId: brief.id, ready: false, note } }))}
          >
            <X /> Not ready
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export function Concerns({ data }: { data: BriefData }) {
  const { brief, concerns } = data;
  const { me } = useSession();
  const { nameOf } = usePeople();
  const { run } = useAction();
  const [body, setBody] = useState("");
  const open = concerns.filter((c) => !c.resolvedAt);
  const resolved = concerns.filter((c) => c.resolvedAt);
  const canResolve = (raisedBy: string) => me.admin || raisedBy === me.id || brief.authorId === me.id;

  return (
    <div className="space-y-3">
      {open.length ? (
        <ul className="space-y-2">
          {open.map((c) => (
            <li key={c.id} className="flex items-start justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3" data-testid="concern">
              <div className="min-w-0 text-sm">
                <p className="whitespace-pre-wrap">{c.body}</p>
                <p className="text-xs text-muted-foreground">
                  {nameOf(c.raisedBy)} · {formatDateTime(c.createdAt)}
                </p>
              </div>
              {canResolve(c.raisedBy) ? (
                <Button size="xs" variant="outline" onClick={() => void run(() => resolveConcern({ data: { id: c.id } }))}>
                  Resolve
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {resolved.length ? (
        <details className="text-sm">
          <summary className="cursor-pointer text-muted-foreground">{resolved.length} resolved</summary>
          <ul className="mt-2 space-y-1">
            {resolved.map((c) => (
              <li key={c.id} className="text-muted-foreground line-through" data-testid="resolved-concern">
                {c.body}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
      <form
        className="flex flex-col gap-2 sm:flex-row sm:items-start"
        onSubmit={(e) => {
          e.preventDefault();
          void run(async () => {
            await raiseConcern({ data: { briefId: brief.id, body } });
            setBody("");
          });
        }}
      >
        <Textarea aria-label="Concern" placeholder="Raise a concern" rows={1} value={body} onChange={(e) => setBody(e.target.value)} />
        <Button type="submit" variant="outline" disabled={!body.trim()}>
          Raise
        </Button>
      </form>
    </div>
  );
}
