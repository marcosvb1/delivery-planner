import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { AiTools, Suggestions } from "@/client/brief/AiTools";
import { BriefContext } from "@/client/brief/Context";
import { Discussion } from "@/client/brief/Discussion";
import { BriefDocument } from "@/client/brief/Document";
import { Concerns, Readiness } from "@/client/brief/Readiness";
import { BriefVersions } from "@/client/brief/Versions";
import { AppShell } from "@/client/components/AppShell";
import { ConfirmButton } from "@/client/components/ConfirmButton";
import { Nav } from "@/client/components/Nav";
import { BackLink, PageHeader } from "@/client/components/PageHeader";
import { ProgressCount } from "@/client/components/ProgressCount";
import { StatusBadge } from "@/client/components/StatusBadge";
import { Button } from "@/client/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/client/components/ui/native-select";
import { useAction, usePeople } from "@/client/lib/session";
import { BRIEF_STATUSES } from "@/lib/labels";
import { getAiAvailable } from "@/serverFunctions/app";
import { deleteBrief, getBrief, setBriefStatus } from "@/serverFunctions/briefs";
import { createPlan } from "@/serverFunctions/plans";

export const Route = createFileRoute("/briefs/$briefId")({
  loader: async ({ params }) => {
    const [data, { ai }] = await Promise.all([getBrief({ data: { id: params.briefId } }), getAiAvailable()]);
    return { data, ai };
  },
  head: ({ loaderData }) => ({ meta: loaderData ? [{ title: `${loaderData.data.brief.title} · Delivery Planner` }] : [] }),
  component: BriefPage,
});

function Section({ title, children, testId }: { title: string; children: ReactNode; testId?: string }) {
  return (
    <section className="space-y-3" data-testid={testId}>
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function BriefPage() {
  const { data, ai } = Route.useLoaderData();
  const { brief, initiative, plan, can, concerns } = data;
  const { nameOf } = usePeople();
  const { run } = useAction();
  const navigate = useNavigate();
  const openConcerns = concerns.filter((c) => !c.resolvedAt).length;

  return (
    <AppShell nav={<Nav />}>
      <PageHeader
        backLink={
          initiative ? (
            <BackLink to="/initiatives/$initiativeId" params={{ initiativeId: initiative.id }}>
              {initiative.title}
            </BackLink>
          ) : (
            <BackLink to="/briefs">Briefs</BackLink>
          )
        }
        title={brief.title}
        description={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge value={brief.status} labels={BRIEF_STATUSES} />
            <span>By {nameOf(brief.authorId)}</span>
            <span>·</span>
            <span data-testid="brief-version">Version {brief.version}</span>
            {openConcerns ? (
              <>
                <span>·</span>
                <span className="text-destructive">
                  {openConcerns} open {openConcerns === 1 ? "concern" : "concerns"}
                </span>
              </>
            ) : null}
          </div>
        }
        actions={
          <>
            {can.write ? (
              <NativeSelect
                aria-label="Brief status"
                data-testid="brief-status"
                value={brief.status}
                onChange={(e) => void run(() => setBriefStatus({ data: { id: brief.id, status: e.target.value as never } }))}
              >
                {Object.entries(BRIEF_STATUSES).map(([value, label]) => (
                  <NativeSelectOption key={value} value={value} disabled={value === "done"}>
                    {label}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            ) : null}
            {plan ? (
              <Button variant="outline" nativeButton={false} render={<Link to="/briefs/$briefId/plan" params={{ briefId: brief.id }} />}>
                Plan
              </Button>
            ) : can.write ? (
              <Button
                variant="outline"
                data-testid="create-plan"
                onClick={() =>
                  void run(async () => {
                    await createPlan({ data: { briefId: brief.id } });
                    await navigate({ to: "/briefs/$briefId/plan", params: { briefId: brief.id } });
                  })
                }
              >
                Create plan
              </Button>
            ) : null}
            {can.manage ? (
              <ConfirmButton
                trigger={<Button variant="destructive">Delete</Button>}
                title="Delete this brief?"
                description="Its versions, files, discussion and plan are deleted too."
                confirmLabel="Delete brief"
                onConfirm={() =>
                  void run(async () => {
                    const { initiativeId } = await deleteBrief({ data: { id: brief.id } });
                    await navigate({ to: "/initiatives/$initiativeId", params: { initiativeId } });
                  })
                }
              />
            ) : null}
          </>
        }
      />

      {plan ? (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className="text-muted-foreground">Plan from version {plan.sourceVersion}</span>
          <ProgressCount done={plan.done} total={plan.total} />
        </div>
      ) : null}

      {ai && can.write ? <AiTools data={data} /> : null}
      <Suggestions data={data} />
      <BriefDocument key={brief.version} data={data} />

      <Section title="Readiness" testId="readiness">
        <Readiness data={data} />
      </Section>
      <Section title="Concerns" testId="concerns">
        <Concerns data={data} />
      </Section>
      <Section title="Context" testId="context">
        <BriefContext data={data} />
      </Section>
      <Section title="Discussion" testId="discussion">
        <Discussion data={data} />
      </Section>
      <Section title="Versions" testId="versions">
        <BriefVersions data={data} />
      </Section>
    </AppShell>
  );
}
