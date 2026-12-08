import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { BarChart3, Plus, Trash2 } from "lucide-react";
import { AppShell } from "@/client/components/AppShell";
import { ConfirmButton } from "@/client/components/ConfirmButton";
import { EmptyState } from "@/client/components/EmptyState";
import { LabeledField } from "@/client/components/Field";
import { FormDialog, text } from "@/client/components/FormDialog";
import { GoalFields, goalValues } from "@/client/components/GoalForm";
import { Nav } from "@/client/components/Nav";
import { BackLink, PageHeader } from "@/client/components/PageHeader";
import { ProgressCount } from "@/client/components/ProgressCount";
import { StatusBadge } from "@/client/components/StatusBadge";
import { Button } from "@/client/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle, CardDescription } from "@/client/components/ui/card";
import { Input } from "@/client/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/client/components/ui/table";
import { formatDate, useAction, usePeople, useSession } from "@/client/lib/session";
import { GOAL_STATUSES, HEALTHS, INITIATIVE_STATUSES } from "@/lib/labels";
import { addMetric, deleteGoal, deleteMetric, getGoal, recordResult, updateGoal } from "@/serverFunctions/goals";

export const Route = createFileRoute("/goals/$goalId")({
  loader: ({ params }) => getGoal({ data: { id: params.goalId } }),
  head: ({ loaderData }) => ({ meta: loaderData ? [{ title: `${loaderData.goal.title} · Delivery Planner` }] : [] }),
  component: GoalPage,
});

type Metric = Awaited<ReturnType<typeof getGoal>>["metrics"][number];

function GoalPage() {
  const { goal, metrics, initiatives } = Route.useLoaderData();
  const { me } = useSession();
  const { nameOf } = usePeople();
  const { run } = useAction();
  const navigate = useNavigate();
  const canDelete = me.admin || goal.createdBy === me.id || goal.ownerId === me.id;

  return (
    <AppShell nav={<Nav />}>
      <PageHeader
        backLink={<BackLink to="/">Goals</BackLink>}
        title={goal.title}
        description={
          <div className="flex flex-wrap items-center gap-2">
            <span>{goal.framework}</span>
            <span>·</span>
            <span>Owner: {nameOf(goal.ownerId)}</span>
            {goal.targetDate ? (
              <>
                <span>·</span>
                <span>Target {formatDate(goal.targetDate)}</span>
              </>
            ) : null}
          </div>
        }
        actions={
          <>
            {me.canWrite ? (
              <FormDialog
                wide
                title="Edit goal"
                submitLabel="Save"
                trigger={<Button variant="outline">Edit</Button>}
                onSubmit={(values) => run(() => updateGoal({ data: { id: goal.id, ...goalValues(values) } }))}
              >
                <GoalFields goal={goal} />
              </FormDialog>
            ) : null}
            {canDelete ? (
              <ConfirmButton
                trigger={<Button variant="destructive">Delete</Button>}
                title="Delete this goal?"
                description="Its metrics and results are deleted. Its initiatives stay, unlinked."
                confirmLabel="Delete goal"
                onConfirm={() =>
                  void run(async () => {
                    await deleteGoal({ data: { id: goal.id } });
                    await navigate({ to: "/" });
                  })
                }
              />
            ) : null}
          </>
        }
      />

      <div className="flex flex-wrap gap-2" data-testid="goal-summary">
        <StatusBadge value={goal.status} labels={GOAL_STATUSES} />
        <StatusBadge value={goal.health} labels={HEALTHS} />
        <span className="text-sm text-muted-foreground">Confidence {goal.confidence}%</span>
      </div>
      {goal.description ? <p className="whitespace-pre-wrap">{goal.description}</p> : null}

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Metrics</h2>
          {me.canWrite ? (
            <FormDialog
              title="Add metric"
              submitLabel="Add metric"
              trigger={
                <Button variant="outline" size="sm" data-testid="add-metric">
                  <Plus /> Add metric
                </Button>
              }
              onSubmit={(values) =>
                run(() =>
                  addMetric({
                    data: { goalId: goal.id, name: text(values, "name"), unit: text(values, "unit"), target: Number(text(values, "target")) },
                  }),
                )
              }
            >
              <LabeledField id="metric-name" label="Name">
                <Input id="metric-name" name="name" required />
              </LabeledField>
              <div className="grid grid-cols-2 gap-4">
                <LabeledField id="metric-unit" label="Unit">
                  <Input id="metric-unit" name="unit" placeholder="%" />
                </LabeledField>
                <LabeledField id="metric-target" label="Target">
                  <Input id="metric-target" name="target" type="number" step="any" required />
                </LabeledField>
              </div>
            </FormDialog>
          ) : null}
        </div>
        {metrics.length === 0 ? (
          <EmptyState icon={BarChart3} size="sm" title="No metrics yet" />
        ) : (
          metrics.map((metric) => <MetricCard key={metric.id} metric={metric} canWrite={me.canWrite} />)
        )}
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Initiatives</h2>
        {initiatives.length === 0 ? (
          <EmptyState size="sm" title="No initiatives linked" description="Link an initiative to this goal from its page." />
        ) : (
          <div className="divide-y divide-border rounded-xl border border-border bg-card" data-testid="goal-initiatives">
            {initiatives.map((i) => (
              <div key={i.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="flex min-w-0 items-center gap-2">
                  <Link to="/initiatives/$initiativeId" params={{ initiativeId: i.id }} className="font-medium hover:underline">
                    {i.title}
                  </Link>
                  <StatusBadge value={i.status} labels={INITIATIVE_STATUSES} />
                </div>
                <ProgressCount done={i.done} total={i.total} />
              </div>
            ))}
          </div>
        )}
      </section>
    </AppShell>
  );
}

function MetricCard({ metric, canWrite }: { metric: Metric; canWrite: boolean }) {
  const { run } = useAction();
  const unit = metric.unit ? ` ${metric.unit}` : "";
  const scale = Math.max(metric.target, ...metric.results.flatMap((r) => [r.target, r.actual]), 1);
  return (
    <Card data-testid="metric">
      <CardHeader>
        <CardTitle>{metric.name}</CardTitle>
        <CardDescription>
          Target {metric.target}
          {unit}
        </CardDescription>
        {canWrite ? (
          <CardAction>
            <ConfirmButton
              trigger={
                <Button variant="ghost" size="icon-sm" aria-label={`Delete ${metric.name}`}>
                  <Trash2 />
                </Button>
              }
              title={`Delete ${metric.name}?`}
              description="Its recorded results are deleted too."
              confirmLabel="Delete metric"
              onConfirm={() => void run(() => deleteMetric({ data: { id: metric.id } }))}
            />
          </CardAction>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-4">
        {metric.results.length ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Period</TableHead>
                <TableHead className="text-right">Target</TableHead>
                <TableHead className="text-right">Actual</TableHead>
                <TableHead className="w-2/5">Actual against target</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {metric.results.map((r) => (
                <TableRow key={r.id} data-testid="result-row">
                  <TableCell>{r.period}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {r.target}
                    {unit}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {r.actual}
                    {unit}
                  </TableCell>
                  <TableCell>
                    <div className="relative h-2 rounded-full bg-muted" title={`${r.actual} of ${r.target}`}>
                      <div className="absolute inset-y-0 left-0 rounded-full bg-primary" style={{ width: `${Math.min(100, (r.actual / scale) * 100)}%` }} />
                      <div className="absolute -inset-y-1 w-0.5 bg-foreground" style={{ left: `${Math.min(100, (r.target / scale) * 100)}%` }} />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : null}
        {canWrite ? (
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const values = new FormData(form);
              void run(async () => {
                await recordResult({
                  data: { metricId: metric.id, period: text(values, "period"), target: Number(text(values, "target")), actual: Number(text(values, "actual")) },
                });
                form.reset();
              });
            }}
          >
            <LabeledField id={`period-${metric.id}`} label="Period">
              <Input id={`period-${metric.id}`} name="period" placeholder="2026-Q3" required className="w-28" />
            </LabeledField>
            <LabeledField id={`rtarget-${metric.id}`} label="Target">
              <Input id={`rtarget-${metric.id}`} name="target" type="number" step="any" defaultValue={metric.target} required className="w-24" />
            </LabeledField>
            <LabeledField id={`actual-${metric.id}`} label="Actual">
              <Input id={`actual-${metric.id}`} name="actual" type="number" step="any" required className="w-24" />
            </LabeledField>
            <Button type="submit" variant="outline">
              Record result
            </Button>
          </form>
        ) : null}
      </CardContent>
    </Card>
  );
}
