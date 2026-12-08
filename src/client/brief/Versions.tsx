import { FileText, GitCompare } from "lucide-react";
import { useState } from "react";
import { ConfirmButton } from "@/client/components/ConfirmButton";
import { MarkdownText } from "@/client/components/MarkdownText";
import { SegmentedToggle } from "@/client/components/SegmentedToggle";
import { Button } from "@/client/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/client/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/client/components/ui/table";
import { errorMessage, formatDateTime, useAction, usePeople } from "@/client/lib/session";
import { diffLines } from "@/lib/diff";
import { getVersion, restoreVersion } from "@/serverFunctions/briefs";
import { toast } from "sonner";
import type { BriefData } from "./types";

type Shown = { version: number; title: string; body: string };

export function BriefVersions({ data }: { data: BriefData }) {
  const { brief, versions, can } = data;
  const { nameOf } = usePeople();
  const { run } = useAction();
  const [shown, setShown] = useState<Shown | null>(null);
  const [mode, setMode] = useState<"view" | "compare">("view");

  async function open(version: number, nextMode: "view" | "compare") {
    try {
      const row = await getVersion({ data: { id: brief.id, version } });
      setMode(nextMode);
      setShown(row);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Version</TableHead>
            <TableHead>Saved by</TableHead>
            <TableHead>When</TableHead>
            <TableHead className="text-right" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {versions.map((v) => (
            <TableRow key={v.version} data-testid="version-row">
              <TableCell>
                v{v.version}
                {v.version === brief.version ? <span className="text-muted-foreground"> (current)</span> : null}
                {v.note ? <div className="text-xs text-muted-foreground">{v.note}</div> : null}
              </TableCell>
              <TableCell>{nameOf(v.savedBy)}</TableCell>
              <TableCell className="whitespace-nowrap">{formatDateTime(v.savedAt)}</TableCell>
              <TableCell className="text-right">
                <div className="flex justify-end gap-1">
                  <Button size="xs" variant="ghost" onClick={() => void open(v.version, "view")}>
                    View
                  </Button>
                  {v.version !== brief.version ? (
                    <>
                      <Button size="xs" variant="ghost" onClick={() => void open(v.version, "compare")}>
                        Compare
                      </Button>
                      {can.manage ? (
                        <ConfirmButton
                          trigger={
                            <Button size="xs" variant="ghost">
                              Restore
                            </Button>
                          }
                          title={`Restore version ${v.version}?`}
                          description={`Its text becomes version ${brief.version + 1}.`}
                          confirmLabel="Restore"
                          onConfirm={() => void run(() => restoreVersion({ data: { id: brief.id, version: v.version } }), `Restored version ${v.version}`)}
                        />
                      ) : null}
                    </>
                  ) : null}
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <Dialog open={shown !== null} onOpenChange={(open) => !open && setShown(null)}>
        <DialogContent className="sm:max-w-2xl">
          {shown ? (
            <>
              <DialogHeader>
                <DialogTitle>
                  Version {shown.version}: {shown.title}
                </DialogTitle>
              </DialogHeader>
              {shown.version !== brief.version ? (
                <SegmentedToggle
                  value={mode}
                  onChange={(value) => setMode(value)}
                  showLabels
                  items={[
                    { value: "view", label: "Text", icon: <FileText /> },
                    { value: "compare", label: "Changes to current", icon: <GitCompare /> },
                  ]}
                />
              ) : null}
              {mode === "view" ? (
                <MarkdownText body={shown.body} />
              ) : (
                <div className="overflow-x-auto rounded-lg border border-border font-mono text-xs" data-testid="version-diff">
                  {diffLines(shown.body, brief.body).map((line, i) => (
                    <div
                      key={i}
                      data-kind={line.kind}
                      className={
                        line.kind === "added"
                          ? "bg-success/10 px-3 whitespace-pre-wrap text-foreground"
                          : line.kind === "removed"
                            ? "bg-destructive/10 px-3 whitespace-pre-wrap text-destructive line-through"
                            : "px-3 whitespace-pre-wrap text-muted-foreground"
                      }
                    >
                      {line.kind === "added" ? "+ " : line.kind === "removed" ? "− " : "  "}
                      {line.text || " "}
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
