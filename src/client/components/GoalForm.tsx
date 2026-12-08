import { Input } from "@/client/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/client/components/ui/native-select";
import { Textarea } from "@/client/components/ui/textarea";
import { LabeledField } from "@/client/components/Field";
import { text } from "@/client/components/FormDialog";
import { usePeople, useSession } from "@/client/lib/session";
import { FRAMEWORKS, GOAL_STATUSES, HEALTHS } from "@/lib/labels";

export interface GoalValues {
  title: string;
  description: string;
  framework: string;
  ownerId: string;
  targetDate: string | null;
  status: string;
  health: string;
  confidence: number;
}

export function GoalFields({ goal }: { goal?: GoalValues }) {
  const { people } = usePeople();
  const { me } = useSession();
  return (
    <>
      <LabeledField id="goal-title" label="Title">
        <Input id="goal-title" name="title" required defaultValue={goal?.title} />
      </LabeledField>
      <LabeledField id="goal-description" label="Description">
        <Textarea id="goal-description" name="description" rows={3} defaultValue={goal?.description} />
      </LabeledField>
      <div className="grid gap-4 sm:grid-cols-2">
        <LabeledField id="goal-framework" label="Framework">
          <NativeSelect id="goal-framework" name="framework" defaultValue={goal?.framework ?? "OKR"} className="w-full">
            {FRAMEWORKS.map((f) => (
              <NativeSelectOption key={f} value={f}>
                {f}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </LabeledField>
        <LabeledField id="goal-owner" label="Owner">
          <NativeSelect id="goal-owner" name="ownerId" defaultValue={goal?.ownerId ?? me.id} className="w-full">
            {people.map((p) => (
              <NativeSelectOption key={p.id} value={p.id}>
                {p.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </LabeledField>
        <LabeledField id="goal-target-date" label="Target date">
          <Input id="goal-target-date" name="targetDate" type="date" defaultValue={goal?.targetDate ?? ""} />
        </LabeledField>
        <LabeledField id="goal-status" label="Status">
          <NativeSelect id="goal-status" name="status" defaultValue={goal?.status ?? "on_track"} className="w-full">
            {Object.entries(GOAL_STATUSES).map(([value, label]) => (
              <NativeSelectOption key={value} value={value}>
                {label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </LabeledField>
        <LabeledField id="goal-health" label="Health">
          <NativeSelect id="goal-health" name="health" defaultValue={goal?.health ?? "healthy"} className="w-full">
            {Object.entries(HEALTHS).map(([value, label]) => (
              <NativeSelectOption key={value} value={value}>
                {label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </LabeledField>
        <LabeledField id="goal-confidence" label="Confidence (0–100)">
          <Input id="goal-confidence" name="confidence" type="number" min={0} max={100} required defaultValue={goal?.confidence ?? 50} />
        </LabeledField>
      </div>
    </>
  );
}

export function goalValues(values: FormData) {
  return {
    title: text(values, "title"),
    description: text(values, "description"),
    framework: text(values, "framework") as never,
    ownerId: text(values, "ownerId"),
    targetDate: text(values, "targetDate") || null,
    status: text(values, "status") as never,
    health: text(values, "health") as never,
    confidence: Number(text(values, "confidence")),
  };
}
