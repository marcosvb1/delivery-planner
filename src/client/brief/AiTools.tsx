import { Sparkles } from "lucide-react";
import { LabeledField } from "@/client/components/Field";
import { FormDialog, text } from "@/client/components/FormDialog";
import { Button } from "@/client/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/client/components/ui/native-select";
import { Textarea } from "@/client/components/ui/textarea";
import { useAction } from "@/client/lib/session";
import { headings } from "@/lib/sections";
import { BRIEF_SECTIONS } from "@/lib/labels";
import { decideSuggestion, draftBrief, suggestEdit } from "@/serverFunctions/briefs";
import type { BriefData } from "./types";

export function AiTools({ data }: { data: BriefData }) {
  const { brief } = data;
  const { run } = useAction();
  const sections = [...new Set([...headings(brief.body), ...BRIEF_SECTIONS])];
  return (
    <div className="flex flex-wrap gap-2" data-testid="ai-tools">
      <FormDialog
        title="Draft with AI"
        submitLabel="Draft"
        trigger={
          <Button variant="outline" size="sm">
            <Sparkles /> Draft with AI
          </Button>
        }
        onSubmit={(values) => run(() => draftBrief({ data: { briefId: brief.id, baseVersion: brief.version, description: text(values, "description") } }), "Draft saved as a new version")}
      >
        <LabeledField id="ai-description" label="What is this brief about?">
          <Textarea id="ai-description" name="description" rows={4} required />
        </LabeledField>
      </FormDialog>
      <FormDialog
        title="Suggest an edit"
        submitLabel="Suggest"
        trigger={
          <Button variant="outline" size="sm">
            <Sparkles /> Suggest an edit
          </Button>
        }
        onSubmit={(values) => run(() => suggestEdit({ data: { briefId: brief.id, section: text(values, "section"), request: text(values, "request") } }))}
      >
        <LabeledField id="ai-section" label="Section">
          <NativeSelect id="ai-section" name="section" className="w-full">
            {sections.map((s) => (
              <NativeSelectOption key={s} value={s}>
                {s}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </LabeledField>
        <LabeledField id="ai-request" label="What should change?">
          <Textarea id="ai-request" name="request" rows={3} required />
        </LabeledField>
      </FormDialog>
    </div>
  );
}

export function Suggestions({ data }: { data: BriefData }) {
  const { suggestions, can } = data;
  const { run } = useAction();
  if (!suggestions.length) return null;
  return (
    <ul className="space-y-3">
      {suggestions.map((s) => (
        <li key={s.id} className="space-y-2 rounded-xl border border-primary/30 bg-primary/5 p-4" data-testid="suggestion">
          <p className="text-sm font-medium">
            Suggested edit to {s.section}: <span className="font-normal text-muted-foreground">{s.request}</span>
          </p>
          <p className="text-sm whitespace-pre-wrap">{s.proposed}</p>
          {can.manage ? (
            <div className="flex gap-2">
              <Button size="sm" onClick={() => void run(() => decideSuggestion({ data: { id: s.id, accept: true } }))}>
                Accept
              </Button>
              <Button size="sm" variant="outline" onClick={() => void run(() => decideSuggestion({ data: { id: s.id, accept: false } }))}>
                Reject
              </Button>
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
