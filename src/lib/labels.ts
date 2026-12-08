export const FRAMEWORKS = ["OKR", "OGSM", "V2MOM", "AARRR", "HEART", "North Star"] as const;

export const GOAL_STATUSES = {
  on_track: "On track",
  at_risk: "At risk",
  off_track: "Off track",
  achieved: "Achieved",
} as const;

export const HEALTHS = {
  healthy: "Healthy",
  watch: "Needs attention",
  unhealthy: "Unhealthy",
} as const;

export const INITIATIVE_STATUSES = {
  proposed: "Proposed",
  active: "Active",
  paused: "Paused",
  done: "Done",
} as const;

export const BRIEF_STATUSES = {
  draft: "Draft",
  in_review: "In review",
  agreed: "Agreed",
  in_delivery: "In delivery",
  done: "Done",
} as const;

export const TASK_STATUSES = {
  todo: "To do",
  in_progress: "In progress",
  done: "Done",
} as const;

export type GoalStatus = keyof typeof GOAL_STATUSES;
export type Health = keyof typeof HEALTHS;
export type InitiativeStatus = keyof typeof INITIATIVE_STATUSES;
export type BriefStatus = keyof typeof BRIEF_STATUSES;
export type TaskStatus = keyof typeof TASK_STATUSES;

export const keysOf = <T extends Record<string, string>>(o: T) =>
  Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];

export const BRIEF_SECTIONS = ["Problem", "Goals", "Requirements", "Open questions"] as const;

export function briefTemplate(): string {
  return BRIEF_SECTIONS.map((section) => `## ${section}\n\n`).join("\n");
}
