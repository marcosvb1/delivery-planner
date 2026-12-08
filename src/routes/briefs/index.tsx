import { createFileRoute, Link } from "@tanstack/react-router";
import { FileText } from "lucide-react";
import { AppShell } from "@/client/components/AppShell";
import { EmptyState } from "@/client/components/EmptyState";
import { Nav } from "@/client/components/Nav";
import { PageHeader } from "@/client/components/PageHeader";
import { ProgressCount } from "@/client/components/ProgressCount";
import { StatusBadge } from "@/client/components/StatusBadge";
import { Table, TableBody, TableCard, TableCell, TableHead, TableHeader, TableRow } from "@/client/components/ui/table";
import { usePeople } from "@/client/lib/session";
import { BRIEF_STATUSES } from "@/lib/labels";
import { listBriefs } from "@/serverFunctions/briefs";

export const Route = createFileRoute("/briefs/")({
  loader: () => listBriefs(),
  head: () => ({ meta: [{ title: "Briefs · Delivery Planner" }] }),
  component: BriefsPage,
});

function BriefsPage() {
  const briefs = Route.useLoaderData();
  const { nameOf } = usePeople();
  return (
    <AppShell nav={<Nav />}>
      <PageHeader title="Briefs" />
      {briefs.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No briefs yet"
          description={
            <>
              Briefs are written inside an <Link to="/initiatives" className="underline">initiative</Link>.
            </>
          }
        />
      ) : (
        <TableCard>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Brief</TableHead>
                <TableHead>Initiative</TableHead>
                <TableHead>Author</TableHead>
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
                  <TableCell className="text-muted-foreground">{b.initiativeTitle}</TableCell>
                  <TableCell>{nameOf(b.authorId)}</TableCell>
                  <TableCell>
                    <StatusBadge value={b.status} labels={BRIEF_STATUSES} />
                  </TableCell>
                  <TableCell>
                    <ProgressCount done={b.done} total={b.total} />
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
