import { expect } from "/home/user/oss-new/control/runtime/index.mjs";

export async function openAs(runtime, role, options) {
  const context = await runtime.context(role, options);
  return context.newPage();
}

/** Fill and submit the open dialog; `fields` maps labels to values (strings fill, {select} picks). */
export async function submitDialog(page, fields, submit) {
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  for (const [label, value] of Object.entries(fields)) {
    const control = dialog.getByLabel(label, { exact: true });
    if (typeof value === "object") await control.selectOption({ label: value.select });
    else await control.fill(String(value));
  }
  await dialog.getByRole("button", { name: submit, exact: true }).click();
  await expect(dialog).toBeHidden();
}

export async function createGoal(page, goal) {
  await page.goto("/");
  await page.getByTestId("new-goal").click();
  await Promise.all([
    page.waitForURL(/\/goals\/[\w-]+$/),
    submitDialog(page, goal, "Create goal"),
  ]);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(goal.Title);
  return page.url().split("/goals/")[1];
}

export async function createInitiative(page, initiative) {
  await page.goto("/initiatives");
  await page.getByTestId("new-initiative").click();
  await Promise.all([
    page.waitForURL(/\/initiatives\/[\w-]+$/),
    submitDialog(page, initiative, "Create initiative"),
  ]);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(initiative.Title);
  return page.url().split("/initiatives/")[1];
}

export async function createBrief(page, initiativeId, title) {
  await page.goto(`/initiatives/${initiativeId}`);
  await page.getByTestId("new-brief").click();
  await Promise.all([page.waitForURL(/\/briefs\/[\w-]+$/), submitDialog(page, { Title: title }, "Create brief")]);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  return page.url().split("/briefs/")[1];
}

export async function saveBody(page, body) {
  await page.getByTestId("edit-brief").click();
  await page.getByTestId("brief-editor").fill(body);
  await page.getByRole("button", { name: "Save version" }).click();
}

export async function addTask(page, title, description = "") {
  await page.getByTestId("add-task").click();
  await submitDialog(page, { Title: title, Description: description }, "Add");
  await expect(page.getByTestId("task-title").filter({ hasText: title })).toBeVisible();
}

export function task(page, title) {
  return page.getByTestId("task").filter({ has: page.getByTestId("task-title").getByText(title, { exact: true }) }).first();
}

/** Capture the server-function POST a click sends, to replay it as someone else. */
export async function captureCall(page, action) {
  const [request] = await Promise.all([
    page.waitForRequest((r) => r.method() === "POST" && r.url().includes("/_serverFn/")),
    action(),
  ]);
  const url = new URL(request.url());
  const headers = Object.fromEntries(
    Object.entries(request.headers()).filter(([k]) => !["cookie", "host", "content-length", "origin", "referer"].includes(k.toLowerCase())),
  );
  return { path: url.pathname + url.search, headers, body: request.postData() ?? "" };
}

export async function replay(runtime, call, role, replace = {}) {
  let body = call.body;
  for (const [from, to] of Object.entries(replace)) body = body.split(from).join(to);
  const response = await runtime.fetch(call.path, { role, method: "POST", headers: call.headers, body });
  return { status: response.status, text: await response.text() };
}

export const BRIEF_BODY = `## Problem

New teams stall during setup: 38% never invite a second person, and most of them leave within a week.

## Goals

- A new team reaches its first shared project within 10 minutes.
- At least 60% of new workspaces invite a teammate on day one.

## Requirements

- A three-step checklist on the empty workspace: name it, invite people, create the first project.
- Invites can be sent from the checklist with a pre-filled message.
- Progress is saved, so the checklist resumes where the team left off.

## Open questions

- Should the checklist be dismissible before it is complete?
`;
