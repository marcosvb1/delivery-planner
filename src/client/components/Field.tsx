import type { ReactNode } from "react";
import { Label } from "@/client/components/ui/label";

/** A label over its control. */
export function LabeledField({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}
