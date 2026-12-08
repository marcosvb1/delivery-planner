import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Plus, Target } from "lucide-react";
import { z } from "zod";
import { AppShell } from "@/client/components/AppShell";
import { EmptyState } from "@/client/components/EmptyState";
import { FormDialog } from "@/client/components/FormDialog";
import { GoalFields, goalValues } from "@/client/components/GoalForm";
import { Nav } from "@/client/components/Nav";
import { PageHeader } from "@/client/components/PageHeader";
import { StatusBadge } from "@/client/components/StatusBadge";
import { Button } from "@/client/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/client/components/ui/native-select";
import { Table, TableBody, TableCard, TableCell, TableHead, TableHeader, TableRow } from "@/client/components/ui/table";
import { formatDate, useAction, usePeople, useSession } from "@/client/lib/session";
import { FRAMEWORKS, GOAL_STATUSES } from "@/lib/labels";
import { createGoal, listGoals } from "@/serverFunctions/goals";

const search = z.object({
  framework: z.string().optional(),
  owner: z.string().optional(),
  status: z.string().optional(),
});

export const Route = createFileRoute("/")({
  validateSearch: search,
  loaderDeps: ({ search }) => search,
  loader: ({ deps }) =>
    listGoals({ data: { framework: deps.framework, ownerId: deps.owner, status: deps.status } }),
  head: () => ({ meta: [{ title: "Goals · Delivery Planner" }] }),
  component: GoalsPage,
});

function GoalsPage() {
  const goals = Route.useLoaderData();
  const filters = Route.useSearch();
  const navigate = useNavigate({ from: "/" });
  const { me } = useSession();
  const { people, nameOf } = usePeople();
  const { run } = useAction();
  const filtered = Boolean(filters.framework || filters.owner || filters.status);
  const setFilter = (key: keyof typeof filters, value: string) =>
    void navigate({ search: (prev) => ({ ...prev, [key]: value || undefined }) });

  const newGoal = me.canWrite ? (
    <FormDialog
      wide
      title="New goal"
      submitLabel="Create goal"
      trigger={
        <Button data-testid="new-goal">
          <Plus /> New goal
        </Button>
      }
      onSubmit={(values) =>
        run(async () => {
          const { id } = await createGoal({ data: goalValues(values) });
          await navigate({ to: "/goals/$goalId", params: { goalId: id } });
          return id;
        })
      }
    >
      <GoalFields />
    </FormDialog>
  ) : null;

  return (
    <AppShell nav={<Nav />}>
      <PageHeader title="Goals" actions={newGoal} />
      <div className="flex flex-wrap gap-2">
        <NativeSelect aria-label="Framework" data-testid="filter-framework" value={filters.framework ?? ""} onChange={(e) => setFilter("framework", e.target.value)}>
          <NativeSelectOption value="">All frameworks</NativeSelectOption>
          {FRAMEWORKS.map((f) => (
            <NativeSelectOption key={f} value={f}>
              {f}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <NativeSelect aria-label="Owner" data-testid="filter-owner" value={filters.owner ?? ""} onChange={(e) => setFilter("owner", e.target.value)}>
          <NativeSelectOption value="">All owners</NativeSelectOption>
          {people.map((p) => (
            <NativeSelectOption key={p.id} value={p.id}>
              {p.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <NativeSelect aria-label="Status" data-testid="filter-status" value={filters.status ?? ""} onChange={(e) => setFilter("status", e.target.value)}>
          <NativeSelectOption value="">All statuses</NativeSelectOption>
          {Object.entries(GOAL_STATUSES).map(([value, label]) => (
            <NativeSelectOption key={value} value={value}>
              {label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      {goals.length === 0 ? (
        filtered ? (
          <EmptyState kind="filtered" title="No goals match these filters" />
        ) : (
          <EmptyState icon={Target} title="No goals yet" description={me.canWrite ? "Create one and it will appear here." : undefined} />
        )
      ) : (
        <TableCard>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Goal</TableHead>
                <TableHead>Framework</TableHead>
                <TableHead>Owner</TableHead>
                <TableHead>Target</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Confidence</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {goals.map((goal) => (
                <TableRow key={goal.id} data-testid="goal-row">
                  <TableCell className="font-medium">
                    <Link to="/goals/$goalId" params={{ goalId: goal.id }} className="hover:underline">
                      {goal.title}
                    </Link>
                  </TableCell>
                  <TableCell>{goal.framework}</TableCell>
                  <TableCell>{nameOf(goal.ownerId)}</TableCell>
                  <TableCell className="whitespace-nowrap">{formatDate(goal.targetDate)}</TableCell>
                  <TableCell>
                    <StatusBadge value={goal.status} labels={GOAL_STATUSES} />
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{goal.confidence}%</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableCard>
      )}
    </AppShell>
  );
}
