import { startRuntime, expect } from "/home/user/oss-new/control/runtime/index.mjs";
import { addTask, BRIEF_BODY, createBrief, createGoal, createInitiative, openAs, saveBody, submitDialog, task } from "./helpers.mjs";

const runtime = await startRuntime();
try {
  // The member opens the app once, so they can be picked and mentioned.
  const memberPage = await openAs(runtime, "member");
  await memberPage.goto("/");
  await expect(memberPage.getByRole("heading", { name: "Goals" })).toBeVisible();

  const page = await openAs(runtime, "owner");
  await page.goto("/");
  await runtime.assertBackLink(page);

  // F001: goals with metrics and results, and list filters.
  const goalId = await createGoal(page, {
    Title: "Grow weekly active teams",
    Description: "More teams get value in their first week and keep coming back.",
    Framework: { select: "OKR" },
    "Target date": "2026-12-31",
    Status: { select: "On track" },
    Health: { select: "Healthy" },
    "Confidence (0–100)": "70",
  });
  await expect(page.getByTestId("goal-summary")).toContainText("Confidence 70%");
  await page.getByTestId("add-metric").click();
  await submitDialog(page, { Name: "Weekly active teams", Unit: "teams", Target: "400" }, "Add metric");
  const metric = page.getByTestId("metric").filter({ hasText: "Weekly active teams" });
  await expect(metric).toContainText("Target 400 teams");
  for (const [period, target, actual] of [["2026-Q2", "300", "284"], ["2026-Q3", "400", "352"]]) {
    await metric.getByLabel("Period").fill(period);
    await metric.getByLabel("Target", { exact: true }).fill(target);
    await metric.getByLabel("Actual").fill(actual);
    await metric.getByRole("button", { name: "Record result" }).click();
    await expect(metric.getByTestId("result-row").filter({ hasText: period })).toContainText(actual);
  }
  await expect(metric.getByTestId("result-row")).toHaveCount(2);

  const otherGoalId = await createGoal(page, {
    Title: "Raise activation NPS",
    Framework: { select: "North Star" },
    Status: { select: "At risk" },
    "Confidence (0–100)": "40",
  });
  await page.goto("/");
  await expect(page.getByTestId("goal-row")).toHaveCount(2);
  await page.getByTestId("filter-framework").selectOption("OKR");
  await expect(page.getByTestId("goal-row")).toHaveCount(1);
  await expect(page.getByTestId("goal-row")).toContainText("Grow weekly active teams");
  await page.getByTestId("filter-framework").selectOption("");
  await page.getByTestId("filter-status").selectOption("at_risk");
  await expect(page.getByTestId("goal-row")).toHaveCount(1);
  await expect(page.getByTestId("goal-row")).toContainText("Raise activation NPS");
  await page.getByTestId("filter-status").selectOption("");
  await page.getByTestId("filter-owner").selectOption({ label: "member" });
  await expect(page.getByText("No goals match these filters")).toBeVisible();

  // F002: initiatives link to at most one goal; deleting a goal unlinks them.
  const initiativeId = await createInitiative(page, {
    Title: "Self-serve onboarding",
    Summary: "Let new teams set up without a call.",
    Status: { select: "Active" },
    Goal: { select: "Grow weekly active teams" },
  });
  await expect(page.getByTestId("initiative-goal")).toContainText("Grow weekly active teams");
  const sideId = await createInitiative(page, { Title: "Survey new admins", Goal: { select: "Raise activation NPS" } });
  await page.goto(`/goals/${otherGoalId}`);
  await expect(page.getByTestId("goal-initiatives")).toContainText("Survey new admins");
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await Promise.all([page.waitForURL((u) => u.pathname === "/"), page.getByRole("alertdialog").getByRole("button", { name: "Delete goal" }).click()]);
  await page.goto(`/initiatives/${sideId}`);
  await expect(page.getByTestId("initiative-goal")).toHaveText("No goal");

  // F003: briefs with versions, conflict refusal, compare, restore and context.
  const briefId = await createBrief(page, initiativeId, "Guided workspace setup");
  await expect(page.getByTestId("brief-version")).toHaveText("Version 1");
  await saveBody(page, BRIEF_BODY);
  await expect(page.getByTestId("brief-version")).toHaveText("Version 2");
  await expect(page.getByTestId("brief-body")).toContainText("A three-step checklist");

  const second = await openAs(runtime, "owner");
  await second.goto(`/briefs/${briefId}`);
  await second.getByTestId("edit-brief").click();
  await saveBody(page, BRIEF_BODY.replace("10 minutes", "15 minutes"));
  await expect(page.getByTestId("brief-version")).toHaveText("Version 3");
  await second.getByTestId("brief-editor").fill("## Problem\n\nAn older edit.");
  await second.getByRole("button", { name: "Save version" }).click();
  await expect(second.getByText("Someone saved this brief after you opened it")).toBeVisible();
  await second.reload();
  await expect(second.getByTestId("brief-version")).toHaveText("Version 3");
  await second.context().close();

  const versions = page.getByTestId("version-row");
  await expect(versions).toHaveCount(3);
  await versions.filter({ hasText: "v2" }).getByRole("button", { name: "Compare" }).click();
  const diff = page.getByTestId("version-diff");
  await expect(diff.locator('[data-kind="removed"]')).toContainText("10 minutes");
  await expect(diff.locator('[data-kind="added"]')).toContainText("15 minutes");
  await page.keyboard.press("Escape");
  await versions.filter({ hasText: "v2" }).getByRole("button", { name: "Restore" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Restore" }).click();
  await expect(page.getByTestId("brief-version")).toHaveText("Version 4");
  await expect(page.getByTestId("brief-body")).toContainText("10 minutes");
  await expect(versions.first()).toContainText("Restored version 2");

  await page.getByTestId("add-link").click();
  await submitDialog(
    page,
    { URL: "https://example.com/research/onboarding-interviews", Label: "Onboarding interviews", Notes: "Twelve admins described where setup stalled." },
    "Add link",
  );
  await page.getByTestId("upload-file").setInputFiles({ name: "setup-funnel.csv", mimeType: "text/csv", buffer: Buffer.from("step,teams\ncreated,1000\ninvited,380\n") });
  const fileLink = page.getByTestId("context-item").getByRole("link", { name: "setup-funnel.csv" });
  await expect(fileLink).toBeVisible();
  await expect(page.getByTestId("context-item")).toHaveCount(2);
  const fileHref = await fileLink.getAttribute("href");
  const file = await runtime.fetch(fileHref, { role: "member" });
  expect(file.status).toBe(200);
  expect(await file.text()).toContain("invited,380");
  await page.getByTestId("upload-file").setInputFiles({ name: "scratch.txt", mimeType: "text/plain", buffer: Buffer.from("draft") });
  await page.getByRole("button", { name: "Remove scratch.txt" }).click();
  await expect(page.getByTestId("context-item")).toHaveCount(2);

  // F004: readiness votes, concerns and threaded discussion with mentions.
  const readiness = page.getByTestId("readiness");
  await readiness.getByRole("button", { name: "Not ready" }).click();
  await expect(page.getByTestId("vote-tally")).toHaveText("0 ready · 1 not ready");
  await readiness.getByLabel("Vote note").fill("Copy for the invite step is final");
  await readiness.getByRole("button", { name: "Ready", exact: true }).click();
  await expect(page.getByTestId("vote-tally")).toHaveText("1 ready · 0 not ready");
  await expect(readiness.getByTestId("vote")).toContainText("Copy for the invite step is final");

  const concerns = page.getByTestId("concerns");
  await concerns.getByLabel("Concern").fill("We have no data on teams that skip the checklist.");
  await concerns.getByRole("button", { name: "Raise" }).click();
  await expect(concerns.getByTestId("concern")).toContainText("skip the checklist");
  await expect(page.getByText("1 open concern")).toBeVisible();
  await concerns.getByRole("button", { name: "Resolve" }).click();
  await expect(concerns.getByTestId("concern")).toHaveCount(0);

  const discussion = page.getByTestId("discussion");
  await discussion.getByLabel("Comment").fill("@member can you check the invite message wording?");
  await discussion.getByRole("button", { name: "Comment", exact: true }).click();
  const thread = discussion.getByTestId("comment-thread").first();
  await expect(thread.getByTestId("mention")).toHaveText("@member");
  await thread.getByRole("button", { name: "Edit" }).click();
  await thread.getByLabel("Edit comment").fill("@member can you check the invite message wording and length?");
  await thread.getByRole("button", { name: "Save" }).click();
  await expect(thread.getByTestId("comment-body")).toContainText("and length?");
  await thread.getByRole("button", { name: "Reply", exact: true }).click();
  await thread.getByLabel("Reply").fill("Shorter is better; keep it under 200 characters.");
  await thread.locator("form").getByRole("button", { name: "Reply" }).click();
  await expect(thread.getByTestId("branch")).toContainText("under 200 characters");
  await thread.getByRole("button", { name: "Resolve branch" }).click();
  await submitDialog(page, { Summary: "Invite message stays under 200 characters." }, "Resolve");
  await expect(discussion.getByTestId("comment-thread")).toHaveCount(2);
  await expect(discussion.getByTestId("comment-thread").nth(1)).toContainText("Invite message stays under 200 characters.");
  await expect(thread).toContainText("Resolved");

  // F006 with no provider: the AI controls stay hidden and everything works by hand.
  await expect(page.getByTestId("ai-tools")).toHaveCount(0);

  // F005: plans of tasks with acceptance criteria.
  await page.getByTestId("brief-status").selectOption("agreed");
  await expect(page.getByTestId("status-badge").first()).toHaveText("Agreed");
  await Promise.all([page.waitForURL(/\/plan$/), page.getByTestId("create-plan").click()]);
  await expect(page.getByTestId("plan-source")).toHaveText("From version 4");
  await addTask(page, "Checklist on the empty workspace", "Three steps with progress saved per workspace.");
  await addTask(page, "Invite from the checklist");
  await addTask(page, "Resume the checklist after reload");
  await expect(page.getByTestId("task-key")).toHaveText(["T-1", "T-2", "T-3"]);

  const t1 = task(page, "Checklist on the empty workspace");
  await t1.getByRole("button", { name: "Subtask" }).click();
  await submitDialog(page, { Title: "Store checklist progress" }, "Add");
  await expect(t1.getByTestId("subtask")).toContainText("T-4");
  for (const text of ["Shows name, invite and project steps", "Hidden once all steps are done"]) {
    await t1.getByLabel("New criterion for T-1").fill(text);
    await t1.getByLabel("New criterion for T-1").press("Enter");
    await expect(t1.getByTestId("criterion").filter({ hasText: text })).toBeVisible();
  }
  await t1.getByRole("checkbox", { name: "Shows name, invite and project steps" }).click();
  await expect(t1.getByTestId("criteria-count").first()).toContainText("1/2 met");
  await t1.getByRole("button", { name: "Delete criterion Hidden once all steps are done" }).click();
  await expect(t1.getByTestId("criterion")).toHaveCount(1);

  await task(page, "Resume the checklist after reload").getByRole("button", { name: "Move T-3 up" }).click();
  await expect(page.locator('[data-testid="task"] > div [data-testid="task-key"]').first()).toHaveText("T-1");
  await expect(page.getByTestId("task").nth(1).getByTestId("task-key").first()).toHaveText("T-3");
  await task(page, "Invite from the checklist").getByRole("button", { name: "Edit" }).first().click();
  await submitDialog(page, { Title: "Send invites from the checklist" }, "Save");
  await expect(page.getByTestId("task-title").filter({ hasText: "Send invites from the checklist" })).toBeVisible();
  await page.getByLabel("Assignee of T-2").selectOption({ label: "member" });
  await expect(page.getByLabel("Assignee of T-2")).toHaveValue("member");

  for (const key of ["T-1", "T-4", "T-3"]) {
    await page.getByLabel(`Status of ${key}`).selectOption("done");
    await expect(page.getByLabel(`Status of ${key}`)).toHaveValue("done");
  }
  await expect(page.getByTestId("overall-progress")).toHaveText("3/4");
  await expect(page.getByTestId("status-badge").first()).toHaveText("In delivery");
  await page.getByLabel("Status of T-2").selectOption("done");
  await expect(page.getByTestId("overall-progress")).toHaveText("4/4");
  await expect(page.getByTestId("status-badge").first()).toHaveText("Done");

  // F007: the hand-off export, for a member's browser or a token.
  const md = await runtime.fetch(`/api/briefs/${briefId}/export`, { role: "member" });
  expect(md.status).toBe(200);
  const markdown = await md.text();
  expect(markdown).toContain("# Guided workspace setup");
  expect(markdown).toContain("- [x] T-1 Checklist on the empty workspace [Done]");
  expect(markdown).toContain("  - [x] T-4 Store checklist progress");
  expect(markdown).toContain("- [x] Shows name, invite and project steps");
  const json = await (await runtime.fetch(`/api/briefs/${briefId}/export?format=json`, { role: "owner" })).json();
  expect(json.title).toBe("Guided workspace setup");
  expect(json.plan.tasks.map((t) => t.key)).toEqual(["T-1", "T-3", "T-2"]);
  expect(json.plan.tasks[0].subtasks[0].title).toBe("Store checklist progress");
  expect(json.plan.tasks[2].assignee).toBe("member@example.test");
  expect((await runtime.fetch(`/api/briefs/does-not-exist/export`, { role: "owner" })).status).toBe(404);
  await expect(page.getByRole("button", { name: "Copy for agent" })).toBeVisible();

  // The goal page shows delivery progress apart from measured results.
  await page.goto(`/goals/${goalId}`);
  await expect(page.getByTestId("goal-initiatives")).toContainText("Self-serve onboarding");
  await expect(page.getByTestId("goal-initiatives")).toContainText("4/4");
  await page.goto(`/initiatives/${initiativeId}`);
  await expect(page.getByTestId("brief-row")).toContainText("Done");
  await expect(page.getByTestId("brief-row")).toContainText("4/4");

  // Phone-sized smoke.
  const phone = await openAs(runtime, "member", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await phone.goto(`/briefs/${briefId}`);
  await expect(phone.getByRole("heading", { level: 1 })).toHaveText("Guided workspace setup");
  await expect(phone.getByTestId("brief-body")).toBeVisible();
  await phone.context().close();

  await page.goto(`/briefs/${briefId}/plan`);
  await expect(page.getByTestId("task")).toHaveCount(3);
  await runtime.screenshot(page);
} finally {
  await runtime.close();
}
