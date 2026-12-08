import { Badge } from "@/client/components/ui/badge";

const TONE: Record<string, "soft" | "secondary" | "destructive" | "outline" | "success"> = {
  on_track: "success",
  at_risk: "soft",
  off_track: "destructive",
  achieved: "success",
  healthy: "success",
  watch: "soft",
  unhealthy: "destructive",
  proposed: "outline",
  active: "soft",
  paused: "secondary",
  draft: "outline",
  in_review: "soft",
  agreed: "success",
  in_delivery: "soft",
  done: "success",
  todo: "outline",
  in_progress: "soft",
};

export function StatusBadge({ value, labels }: { value: string; labels: Record<string, string> }) {
  return (
    <Badge variant={TONE[value] ?? "outline"} data-testid="status-badge">
      {labels[value] ?? value}
    </Badge>
  );
}
