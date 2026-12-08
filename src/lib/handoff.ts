import { BRIEF_STATUSES, TASK_STATUSES, type BriefStatus, type TaskStatus } from "./labels";

export interface HandoffTask {
  key: string;
  title: string;
  description: string;
  status: TaskStatus;
  assignee: string | null;
  criteria: { text: string; met: boolean }[];
  subtasks: HandoffTask[];
}

export interface Handoff {
  id: string;
  title: string;
  status: BriefStatus;
  version: number;
  body: string;
  plan: { sourceVersion: number; tasks: HandoffTask[] } | null;
}

/** The brief and its plan as Markdown a coding agent can work from. */
export function handoffMarkdown(h: Handoff): string {
  const lines = [
    `# ${h.title}`,
    "",
    `Status: ${BRIEF_STATUSES[h.status] ?? h.status} · Version ${h.version}`,
    "",
    h.body.trim(),
    "",
  ];
  if (h.plan) {
    lines.push(`# Plan (from version ${h.plan.sourceVersion})`, "");
    const write = (task: HandoffTask, depth: number) => {
      const pad = "  ".repeat(depth);
      const box = task.status === "done" ? "x" : " ";
      const who = task.assignee ? ` (${task.assignee})` : "";
      lines.push(`${pad}- [${box}] ${task.key} ${task.title} [${TASK_STATUSES[task.status] ?? task.status}]${who}`);
      if (task.description.trim()) {
        for (const line of task.description.trim().split("\n")) lines.push(`${pad}  ${line}`);
      }
      if (task.criteria.length) {
        lines.push(`${pad}  Acceptance criteria:`);
        for (const c of task.criteria) lines.push(`${pad}  - [${c.met ? "x" : " "}] ${c.text}`);
      }
      for (const sub of task.subtasks) write(sub, depth + 1);
    };
    for (const task of h.plan.tasks) write(task, 0);
    lines.push("");
  }
  return lines.join("\n");
}

export function progress(tasks: { status: string }[]): { done: number; total: number } {
  return { done: tasks.filter((t) => t.status === "done").length, total: tasks.length };
}
