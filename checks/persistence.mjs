import { startRuntime, expect } from "/home/user/oss-new/control/runtime/index.mjs";
import { addTask, BRIEF_BODY, createBrief, createGoal, createInitiative, openAs, saveBody, submitDialog } from "./helpers.mjs";

const runtime = await startRuntime();
let fileHref;
let goalId;
let briefId;
try {
  const page = await openAs(runtime, "owner");
  goalId = await createGoal(page, { Title: "Reduce time to first value", Framework: { select: "HEART" }, "Confidence (0–100)": "65" });
  await page.getByTestId("add-metric").click();
  await submitDialog(page, { Name: "Median setup minutes", Unit: "min", Target: "10" }, "Add metric");
  const metric = page.getByTestId("metric");
  await metric.getByLabel("Period").fill("2026-Q3");
  await metric.getByLabel("Actual").fill("14");
  await metric.getByRole("button", { name: "Record result" }).click();
  await expect(metric.getByTestId("result-row")).toContainText("2026-Q3");
  const initiativeId = await createInitiative(page, { Title: "Setup checklist", Goal: { select: "Reduce time to first value" } });
  briefId = await createBrief(page, initiativeId, "Checklist brief");
  await saveBody(page, BRIEF_BODY);
  await expect(page.getByTestId("brief-version")).toHaveText("Version 2");
  await page.getByTestId("upload-file").setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("kept across restarts") });
  fileHref = await page.getByTestId("context-item").getByRole("link", { name: "notes.txt" }).getAttribute("href");
  await Promise.all([page.waitForURL(/\/plan$/), page.getByTestId("create-plan").click()]);
  await addTask(page, "Build the checklist");
  await page.getByLabel("New criterion for T-1").fill("Three steps shown");
  await page.getByLabel("New criterion for T-1").press("Enter");
  await expect(page.getByTestId("criterion")).toContainText("Three steps shown");
  await page.context().close();

  await runtime.restart();

  const after = await openAs(runtime, "owner");
  await after.goto(`/goals/${goalId}`);
  await expect(after.getByRole("heading", { level: 1 })).toHaveText("Reduce time to first value");
  await expect(after.getByTestId("result-row")).toContainText("14");
  await expect(after.getByTestId("goal-initiatives")).toContainText("Setup checklist");
  await after.goto(`/briefs/${briefId}`);
  await expect(after.getByTestId("brief-version")).toHaveText("Version 2");
  await expect(after.getByTestId("brief-body")).toContainText("A three-step checklist");
  await expect(after.getByTestId("version-row")).toHaveCount(2);
  const file = await runtime.fetch(fileHref, { role: "member" });
  expect(file.status).toBe(200);
  expect(await file.text()).toBe("kept across restarts");
  await after.goto(`/briefs/${briefId}/plan`);
  await expect(after.getByTestId("task-key")).toHaveText(["T-1"]);
  await expect(after.getByTestId("criterion")).toContainText("Three steps shown");
} finally {
  await runtime.close();
}
