import { Input } from "@/client/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/client/components/ui/native-select";
import { Textarea } from "@/client/components/ui/textarea";
import { LabeledField } from "@/client/components/Field";
import { text } from "@/client/components/FormDialog";
import { usePeople, useSession } from "@/client/lib/session";
import { INITIATIVE_STATUSES } from "@/lib/labels";

export interface InitiativeValues {
  title: string;
  summary: string;
  ownerId: string;
  status: string;
  goalId: string | null;
}

export function InitiativeFields({ initiative, goals }: { initiative?: InitiativeValues; goals: { id: string; title: string }[] }) {
  const { people } = usePeople();
  const { me } = useSession();
  return (
    <>
      <LabeledField id="initiative-title" label="Title">
        <Input id="initiative-title" name="title" required defaultValue={initiative?.title} />
      </LabeledField>
      <LabeledField id="initiative-summary" label="Summary">
        <Textarea id="initiative-summary" name="summary" rows={3} defaultValue={initiative?.summary} />
      </LabeledField>
      <div className="grid gap-4 sm:grid-cols-2">
        <LabeledField id="initiative-owner" label="Owner">
          <NativeSelect id="initiative-owner" name="ownerId" defaultValue={initiative?.ownerId ?? me.id} className="w-full">
            {people.map((p) => (
              <NativeSelectOption key={p.id} value={p.id}>
                {p.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </LabeledField>
        <LabeledField id="initiative-status" label="Status">
          <NativeSelect id="initiative-status" name="status" defaultValue={initiative?.status ?? "proposed"} className="w-full">
            {Object.entries(INITIATIVE_STATUSES).map(([value, label]) => (
              <NativeSelectOption key={value} value={value}>
                {label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </LabeledField>
      </div>
      <LabeledField id="initiative-goal" label="Goal">
        <NativeSelect id="initiative-goal" name="goalId" defaultValue={initiative?.goalId ?? ""} className="w-full">
          <NativeSelectOption value="">No goal</NativeSelectOption>
          {goals.map((g) => (
            <NativeSelectOption key={g.id} value={g.id}>
              {g.title}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </LabeledField>
    </>
  );
}

export function initiativeValues(values: FormData) {
  return {
    title: text(values, "title"),
    summary: text(values, "summary"),
    ownerId: text(values, "ownerId"),
    status: text(values, "status") as never,
    goalId: text(values, "goalId") || null,
  };
}
