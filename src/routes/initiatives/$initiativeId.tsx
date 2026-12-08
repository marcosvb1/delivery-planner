import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { FileText, Plus } from "lucide-react";
import { AppShell } from "@/client/components/AppShell";
import { ConfirmButton } from "@/client/components/ConfirmButton";
import { EmptyState } from "@/client/components/EmptyState";
import { LabeledField } from "@/client/components/Field";
import { FormDialog, text } from "@/client/components/FormDialog";
import { InitiativeFields, initiativeValues } from "@/client/components/InitiativeForm";
import { Nav } from "@/client/components/Nav";
import { BackLink, PageHeader } from "@/client/components/PageHeader";
import { ProgressCount } from "@/client/components/ProgressCount";
import { StatusBadge } from "@/client/components/StatusBadge";
import { Button } from "@/client/components/ui/button";
import { Input } from "@/client/components/ui/input";
import { Table, TableBody, TableCard, TableCell, TableHead, TableHeader, TableRow } from "@/client/components/ui/table";
import { useAction, usePeople, useSession } from "@/client/lib/session";
import { BRIEF_STATUSES, INITIATIVE_STATUSES } from "@/lib/labels";
import { createBrief } from "@/serverFunctions/briefs";
import { deleteInitiative, getInitiative, listGoals, updateInitiative } from "@/serverFunctions/goals";

export const Route = createFileRoute("/initiatives/$initiativeId")({
  loader: async ({ params }) => {
    const [data, goals] = await Promise.all([getInitiative({ data: { id: params.initiativeId } }), listGoals({ data: {} })]);
    return { ...data, goals: goals.map((g) => ({ id: g.id, title: g.title })) };
  },
  head: ({ loaderData }) => ({ meta: loaderData ? [{ title: `${loaderData.initiative.title} · Delivery Planner` }] : [] }),
  component: InitiativePage,
});

function InitiativePage() {
  const { initiative, goal, briefs, goals } = Route.useLoaderData();
  const { me } = useSession();
  const { nameOf } = usePeople();
  const { run } = useAction();
  const navigate = useNavigate();
  const canDelete = me.admin || initiative.createdBy === me.id || initiative.ownerId === me.id;
  return (
    <AppShell nav={<Nav />}>
      <PageHeader
        backLink={<BackLink to="/initiatives">Initiatives</BackLink>}
        title={initiative.title}
        description={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge value={initiative.status} labels={INITIATIVE_STATUSES} />
            <span>Owner: {nameOf(initiative.ownerId)}</span>
            <span>·</span>
            {goal ? (
              <span data-testid="initiative-goal">
                Goal:{" "}
                <Link to="/goals/$goalId" params={{ goalId: goal.id }} className="text-foreground hover:underline">
                  {goal.title}
                </Link>
              </span>
            ) : (
              <span data-testid="initiative-goal">No goal</span>
            )}
          </div>
        }
        actions={
          <>
            {me.canWrite ? (
              <FormDialog
                wide
                title="Edit initiative"
                submitLabel="Save"
                trigger={<Button variant="outline">Edit</Button>}
                onSubmit={(values) => run(() => updateInitiative({ data: { id: initiative.id, ...initiativeValues(values) } }))}
              >
                <InitiativeFields initiative={initiative} goals={goals} />
              </FormDialog>
            ) : null}
            {canDelete ? (
              <ConfirmButton
                trigger={<Button variant="destructive">Delete</Button>}
                title="Delete this initiative?"
                confirmLabel="Delete initiative"
                onConfirm={() =>
                  void run(async () => {
                    await deleteInitiative({ data: { id: initiative.id } });
                    await navigate({ to: "/initiatives" });
                  })
                }
              />
            ) : null}
          </>
        }
      />
      {initiative.summary ? <p className="whitespace-pre-wrap">{initiative.summary}</p> : null}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Briefs</h2>
          {me.canWrite ? (
            <FormDialog
              title="New brief"
              submitLabel="Create brief"
              trigger={
                <Button variant="outline" size="sm" data-testid="new-brief">
                  <Plus /> New brief
                </Button>
              }
              onSubmit={(values) =>
                run(async () => {
                  const { id } = await createBrief({ data: { initiativeId: initiative.id, title: text(values, "title") } });
                  await navigate({ to: "/briefs/$briefId", params: { briefId: id } });
                  return id;
                })
              }
            >
              <LabeledField id="brief-title" label="Title">
                <Input id="brief-title" name="title" required />
              </LabeledField>
            </FormDialog>
          ) : null}
        </div>
        {briefs.length === 0 ? (
          <EmptyState icon={FileText} size="sm" title="No briefs yet" />
        ) : (
          <TableCard>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Brief</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Plan</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {briefs.map((b) => (
                  <TableRow key={b.id} data-testid="brief-row">
                    <TableCell className="font-medium">
                      <Link to="/briefs/$briefId" params={{ briefId: b.id }} className="hover:underline">
                        {b.title}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <StatusBadge value={b.status} labels={BRIEF_STATUSES} />
                    </TableCell>
                    <TableCell>{b.planId ? <ProgressCount done={b.done} total={b.total} /> : <span className="text-sm text-muted-foreground">No plan</span>}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableCard>
        )}
      </section>
    </AppShell>
  );
}
