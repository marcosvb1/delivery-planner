import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/client/components/AppShell";
import { Nav } from "@/client/components/Nav";
import { PageHeader } from "@/client/components/PageHeader";
import { NativeSelect, NativeSelectOption } from "@/client/components/ui/native-select";
import { Table, TableBody, TableCard, TableCell, TableHead, TableHeader, TableRow } from "@/client/components/ui/table";
import { useAction, useSession } from "@/client/lib/session";
import { updateRole } from "@/serverFunctions/app";

export const Route = createFileRoute("/team")({
  head: () => ({ meta: [{ title: "Team · Delivery Planner" }] }),
  component: TeamPage,
});

const ROLES = { creator: "Creator", reviewer: "Reviewer" } as const;

function TeamPage() {
  const { me, people } = useSession();
  const { run } = useAction();
  return (
    <AppShell nav={<Nav />}>
      <PageHeader
        title="Team"
        description="Creators write goals, initiatives, briefs and plans and vote on readiness. Reviewers read, comment and raise concerns."
      />
      <TableCard>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Member</TableHead>
              <TableHead>Role</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {people.map((p) => (
              <TableRow key={p.id} data-testid="member-row">
                <TableCell>
                  <div className="font-medium">{p.name}</div>
                  <div className="text-xs text-muted-foreground">{p.email}</div>
                </TableCell>
                <TableCell>
                  {me.admin ? (
                    <NativeSelect
                      aria-label={`Role of ${p.email}`}
                      value={p.role}
                      onChange={(e) => void run(() => updateRole({ data: { userId: p.id, role: e.target.value as "creator" | "reviewer" } }))}
                    >
                      {Object.entries(ROLES).map(([value, label]) => (
                        <NativeSelectOption key={value} value={value}>
                          {label}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  ) : (
                    ROLES[p.role]
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableCard>
    </AppShell>
  );
}
