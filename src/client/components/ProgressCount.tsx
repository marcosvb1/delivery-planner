import { Progress } from "@/client/components/ui/progress";

export function ProgressCount({ done, total, testId }: { done: number; total: number; testId?: string }) {
  if (!total) return <span className="text-sm text-muted-foreground">No tasks</span>;
  return (
    <div className="flex min-w-32 items-center gap-2">
      <Progress value={Math.round((done / total) * 100)} className="w-20" />
      <span className="text-sm text-muted-foreground tabular-nums" data-testid={testId}>
        {done}/{total}
      </span>
    </div>
  );
}
