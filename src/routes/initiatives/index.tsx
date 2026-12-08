import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Flag, Plus } from "lucide-react";
import { AppShell } from "@/client/components/AppShell";
import { EmptyState } from "@/client/components/EmptyState";
import { FormDialog } from "@/client/components/FormDialog";
import { InitiativeFields, initiativeValues } from "@/client/components/InitiativeForm";
import { Nav } from "@/client/components/Nav";
import { PageHeader } from "@/client/components/PageHeader";
import { StatusBadge } from "@/client/components/StatusBadge";
import { Button } from "@/client/components/ui/button";
import { Table, TableBody, TableCard, TableCell, TableHead, TableHeader, TableRow } from "@/client/components/ui/table";
import { useAction, usePeople, useSession } from "@/client/lib/session";
import { INITIATIVE_STATUSES } from "@/lib/labels";
import { createInitiative, listGoals, listInitiatives } from "@/serverFunctions/goals";

export const Route = createFileRoute("/initiatives/")({
  loader: async () => {
    const [initiatives, goals] = await Promise.all([listInitiatives(), listGoals({ data: {} })]);
    return { initiatives, goals: goals.map((g) => ({ id: g.id, title: g.title })) };
  },
  head: () => ({ meta: [{ title: "Initiatives · Delivery Planner" }] }),
  component: InitiativesPage,
});

function InitiativesPage() {
  const { initiatives, goals } = Route.useLoaderData();
  const { me } = useSession();
  const { nameOf } = usePeople();
  const { run } = useAction();
  const navigate = useNavigate();
  return (
    <AppShell nav={<Nav />}>
      <PageHeader
        title="Initiatives"
        actions={
          me.canWrite ? (
            <FormDialog
              wide
              title="New initiative"
              submitLabel="Create initiative"
              trigger={
                <Button data-testid="new-initiative">
                  <Plus /> New initiative
                </Button>
              }
              onSubmit={(values) =>
                run(async () => {
                  const { id } = await createInitiative({ data: initiativeValues(values) });
                  await navigate({ to: "/initiatives/$initiativeId", params: { initiativeId: id } });
                  return id;
                })
              }
            >
              <InitiativeFields goals={goals} />
            </FormDialog>
          ) : null
        }
      />
      {initiatives.length === 0 ? (
        <EmptyState icon={Flag} title="No initiatives yet" description={me.canWrite ? "Create one and it will appear here." : undefined} />
      ) : (
        <TableCard>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Initiative</TableHead>
                <TableHead>Goal</TableHead>
                <TableHead>Owner</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {initiatives.map((i) => (
                <TableRow key={i.id} data-testid="initiative-row">
                  <TableCell className="font-medium">
                    <Link to="/initiatives/$initiativeId" params={{ initiativeId: i.id }} className="hover:underline">
                      {i.title}
                    </Link>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{i.goalTitle ?? "—"}</TableCell>
                  <TableCell>{nameOf(i.ownerId)}</TableCell>
                  <TableCell>
                    <StatusBadge value={i.status} labels={INITIATIVE_STATUSES} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableCard>
      )}
    </AppShell>
  );
}
