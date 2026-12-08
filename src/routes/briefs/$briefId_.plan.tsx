import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, ListChecks, Plus, Sparkles, Trash2 } from "lucide-react";
import { useState } from "react";
import { AppShell } from "@/client/components/AppShell";
import { ConfirmButton } from "@/client/components/ConfirmButton";
import { CopyButton } from "@/client/components/CopyButton";
import { EmptyState } from "@/client/components/EmptyState";
import { LabeledField } from "@/client/components/Field";
import { FormDialog, text } from "@/client/components/FormDialog";
import { Nav } from "@/client/components/Nav";
import { BackLink, PageHeader } from "@/client/components/PageHeader";
import { ProgressCount } from "@/client/components/ProgressCount";
import { StatusBadge } from "@/client/components/StatusBadge";
import { Button } from "@/client/components/ui/button";
import { Checkbox } from "@/client/components/ui/checkbox";
import { Input } from "@/client/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/client/components/ui/native-select";
import { Textarea } from "@/client/components/ui/textarea";
import { useAction, usePeople, useSession } from "@/client/lib/session";
import { BRIEF_STATUSES, TASK_STATUSES } from "@/lib/labels";
import { getAiAvailable } from "@/serverFunctions/app";
import { generatePlan } from "@/serverFunctions/briefs";
import {
  addCriterion,
  addTask,
  createPlan,
  deleteCriterion,
  deleteTask,
  getPlan,
  moveCriterion,
  moveTask,
  updateCriterion,
  updateTask,
} from "@/serverFunctions/plans";

export const Route = createFileRoute("/briefs/$briefId_/plan")({
  loader: async ({ params }) => {
    const [plan, { ai }] = await Promise.all([getPlan({ data: { briefId: params.briefId } }), getAiAvailable()]);
    return { ...plan, ai };
  },
  head: ({ loaderData }) => ({ meta: loaderData ? [{ title: `Plan: ${loaderData.brief.title} · Delivery Planner` }] : [] }),
  component: PlanPage,
});

type Task = Awaited<ReturnType<typeof getPlan>>["tasks"][number];

function TaskFields({ task }: { task?: Task }) {
  return (
    <>
      <LabeledField id="task-title" label="Title">
        <Input id="task-title" name="title" required defaultValue={task?.title} />
      </LabeledField>
      <LabeledField id="task-description" label="Description">
        <Textarea id="task-description" name="description" rows={4} defaultValue={task?.description} />
      </LabeledField>
    </>
  );
}

function PlanPage() {
  const { brief, plan, tasks, markdown, ai } = Route.useLoaderData();
  const { me } = useSession();
  const { run, pending } = useAction();
  const navigate = useNavigate();
  const top = tasks.filter((t) => !t.parentId);
  const done = tasks.filter((t) => t.status === "done").length;

  const addTaskDialog = (parentId: string | null, trigger: React.ReactElement) =>
    plan ? (
      <FormDialog
        title={parentId ? "New subtask" : "New task"}
        submitLabel="Add"
        trigger={trigger}
        onSubmit={(values) =>
          run(() =>
            addTask({ data: { planId: plan.id, parentId, title: text(values, "title"), description: text(values, "description"), assigneeId: null } }),
          )
        }
      >
        <TaskFields />
      </FormDialog>
    ) : null;

  return (
    <AppShell nav={<Nav />}>
      <PageHeader
        backLink={
          <BackLink to="/briefs/$briefId" params={{ briefId: brief.id }}>
            {brief.title}
          </BackLink>
        }
        title="Plan"
        description={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge value={brief.status} labels={BRIEF_STATUSES} />
            {plan ? <span data-testid="plan-source">From version {plan.sourceVersion}</span> : null}
          </div>
        }
        actions={
          plan ? (
            <>
              <CopyButton value={markdown} successMessage="Copied the plan as Markdown." label="Copy for agent" size="sm" />
              <Button variant="outline" size="sm" nativeButton={false} render={<a href={`/api/briefs/${brief.id}/export?format=json`} target="_blank" rel="noreferrer" />}>
                JSON
              </Button>
            </>
          ) : null
        }
      />

      {!plan ? (
        <EmptyState
          icon={ListChecks}
          title="No plan yet"
          action={
            me.canWrite ? (
              <Button
                pending={pending}
                onClick={() =>
                  void run(async () => {
                    await createPlan({ data: { briefId: brief.id } });
                    await navigate({ to: "/briefs/$briefId/plan", params: { briefId: brief.id } });
                  })
                }
              >
                Create plan
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm" data-testid="plan-progress">
              <span className="font-medium">Overall</span>
              <ProgressCount done={done} total={tasks.length} testId="overall-progress" />
            </div>
            {me.canWrite ? (
              <div className="flex flex-wrap gap-2">
                {ai && brief.status === "agreed" ? (
                  <Button variant="outline" size="sm" pending={pending} onClick={() => void run(() => generatePlan({ data: { briefId: brief.id } }), "Tasks generated")}>
                    <Sparkles /> Generate tasks
                  </Button>
                ) : null}
                {addTaskDialog(
                  null,
                  <Button size="sm" data-testid="add-task">
                    <Plus /> Add task
                  </Button>,
                )}
              </div>
            ) : null}
          </div>
          {top.length === 0 ? (
            <EmptyState size="sm" title="No tasks yet" />
          ) : (
            <ol className="space-y-3">
              {top.map((task, i) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  subtasks={tasks.filter((s) => s.parentId === task.id)}
                  first={i === 0}
                  last={i === top.length - 1}
                  addSubtask={addTaskDialog(
                    task.id,
                    <Button size="xs" variant="ghost">
                      <Plus /> Subtask
                    </Button>,
                  )}
                />
              ))}
            </ol>
          )}
        </>
      )}
    </AppShell>
  );
}

function TaskCard({ task, subtasks, first, last, addSubtask }: { task: Task; subtasks: Task[]; first: boolean; last: boolean; addSubtask: React.ReactNode }) {
  const all = [task, ...subtasks];
  const done = all.filter((t) => t.status === "done").length;
  return (
    <li className="space-y-3 rounded-xl border border-border bg-card p-4" data-testid="task">
      <TaskRow task={task} first={first} last={last} />
      <div className="flex flex-wrap items-center gap-2 pl-1 text-sm" data-testid="task-progress">
        <ProgressCount done={done} total={all.length} />
      </div>
      {subtasks.length ? (
        <ol className="space-y-3 border-l-2 border-border pl-4">
          {subtasks.map((s, i) => (
            <li key={s.id} data-testid="subtask">
              <TaskRow task={s} first={i === 0} last={i === subtasks.length - 1} />
            </li>
          ))}
        </ol>
      ) : null}
      {addSubtask}
    </li>
  );
}

function TaskRow({ task, first, last }: { task: Task; first: boolean; last: boolean }) {
  const { me } = useSession();
  const { people, nameOf } = usePeople();
  const { run } = useAction();
  const [criterion, setCriterion] = useState("");
  const met = task.criteria.filter((c) => c.met).length;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium">
            <span className="mr-2 font-mono text-xs text-muted-foreground" data-testid="task-key">
              {task.key}
            </span>
            <span data-testid="task-title">{task.title}</span>
          </p>
          {task.description ? <p className="text-sm whitespace-pre-wrap text-muted-foreground">{task.description}</p> : null}
        </div>
        {me.canWrite ? (
          <div className="flex flex-wrap items-center gap-1">
            <NativeSelect
              size="sm"
              aria-label={`Status of ${task.key}`}
              value={task.status}
              onChange={(e) => void run(() => updateTask({ data: { id: task.id, status: e.target.value as never } }))}
            >
              {Object.entries(TASK_STATUSES).map(([value, label]) => (
                <NativeSelectOption key={value} value={value}>
                  {label}
                </NativeSelectOption>
              ))}
            </NativeSelect>
            <NativeSelect
              size="sm"
              aria-label={`Assignee of ${task.key}`}
              value={task.assigneeId ?? ""}
              onChange={(e) => void run(() => updateTask({ data: { id: task.id, assigneeId: e.target.value || null } }))}
            >
              <NativeSelectOption value="">Unassigned</NativeSelectOption>
              {people.map((p) => (
                <NativeSelectOption key={p.id} value={p.id}>
                  {p.name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
            <Button size="icon-sm" variant="ghost" aria-label={`Move ${task.key} up`} disabled={first} onClick={() => void run(() => moveTask({ data: { id: task.id, direction: "up" } }))}>
              <ArrowUp />
            </Button>
            <Button size="icon-sm" variant="ghost" aria-label={`Move ${task.key} down`} disabled={last} onClick={() => void run(() => moveTask({ data: { id: task.id, direction: "down" } }))}>
              <ArrowDown />
            </Button>
            <FormDialog
              title={`Edit ${task.key}`}
              submitLabel="Save"
              trigger={
                <Button size="xs" variant="ghost">
                  Edit
                </Button>
              }
              onSubmit={(values) => run(() => updateTask({ data: { id: task.id, title: text(values, "title"), description: text(values, "description") } }))}
            >
              <TaskFields task={task} />
            </FormDialog>
            <ConfirmButton
              trigger={
                <Button size="icon-sm" variant="ghost" aria-label={`Delete ${task.key}`}>
                  <Trash2 />
                </Button>
              }
              title={`Delete ${task.key}?`}
              description={task.parentId ? undefined : "Its subtasks are deleted too."}
              confirmLabel="Delete task"
              onConfirm={() => void run(() => deleteTask({ data: { id: task.id } }))}
            />
          </div>
        ) : (
          <div className="flex items-center gap-2 text-sm">
            <StatusBadge value={task.status} labels={TASK_STATUSES} />
            <span className="text-muted-foreground">{nameOf(task.assigneeId)}</span>
          </div>
        )}
      </div>
      {task.criteria.length || me.canWrite ? (
        <div className="space-y-1.5 rounded-lg bg-muted/50 p-3">
          <p className="text-xs font-medium text-muted-foreground" data-testid="criteria-count">
            Acceptance criteria {task.criteria.length ? `· ${met}/${task.criteria.length} met` : ""}
          </p>
          <ul className="space-y-1">
            {task.criteria.map((c, i) => (
              <li key={c.id} className="flex items-center gap-2 text-sm" data-testid="criterion">
                <Checkbox
                  checked={c.met}
                  disabled={!me.canWrite}
                  aria-label={c.text}
                  onCheckedChange={(checked) => void run(() => updateCriterion({ data: { id: c.id, met: checked === true } }))}
                />
                <span className={c.met ? "flex-1 text-muted-foreground line-through" : "flex-1"}>{c.text}</span>
                {me.canWrite ? (
                  <span className="flex">
                    <Button size="icon-xs" variant="ghost" aria-label="Move up" disabled={i === 0} onClick={() => void run(() => moveCriterion({ data: { id: c.id, direction: "up" } }))}>
                      <ArrowUp />
                    </Button>
                    <Button
                      size="icon-xs"
                      variant="ghost"
                      aria-label="Move down"
                      disabled={i === task.criteria.length - 1}
                      onClick={() => void run(() => moveCriterion({ data: { id: c.id, direction: "down" } }))}
                    >
                      <ArrowDown />
                    </Button>
                    <Button size="icon-xs" variant="ghost" aria-label={`Delete criterion ${c.text}`} onClick={() => void run(() => deleteCriterion({ data: { id: c.id } }))}>
                      <Trash2 />
                    </Button>
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
          {me.canWrite ? (
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void run(async () => {
                  await addCriterion({ data: { taskId: task.id, text: criterion } });
                  setCriterion("");
                });
              }}
            >
              <Input aria-label={`New criterion for ${task.key}`} placeholder="Add a criterion" value={criterion} onChange={(e) => setCriterion(e.target.value)} className="h-8" />
              <Button type="submit" size="sm" variant="outline" disabled={!criterion.trim()}>
                Add
              </Button>
            </form>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
