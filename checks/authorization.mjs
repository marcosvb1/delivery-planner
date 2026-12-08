import { startRuntime, expect } from "/home/user/oss-new/control/runtime/index.mjs";
import { BRIEF_BODY, captureCall, createBrief, createGoal, createInitiative, openAs, replay, saveBody, submitDialog } from "./helpers.mjs";

const runtime = await startRuntime();
try {
  await runtime.assertPrivateAccess(["/", "/initiatives", "/briefs", "/team"]);

  // X001: no sign-in, sign-up or password page of the app's own.
  for (const path of ["/login", "/signin", "/sign-in", "/signup", "/register", "/logout", "/reset-password"]) {
    const res = await runtime.fetch(path, { role: "owner" });
    expect(res.status, path).toBe(404);
  }
  const home = await (await runtime.fetch("/", { role: "member" })).text();
  expect(home).not.toMatch(/type="password"/i);
  expect((await runtime.fetch("/")).status).not.toBe(200);

  const memberPage = await openAs(runtime, "member");
  await memberPage.goto("/");
  await expect(memberPage.getByRole("heading", { name: "Goals" })).toBeVisible();

  // The owner sets up shared work.
  const owner = await openAs(runtime, "owner");
  const goalId = await createGoal(owner, { Title: "Cut support tickets by a third", Framework: { select: "OGSM" } });
  const throwaway = await createGoal(owner, { Title: "Old goal" });
  await owner.getByRole("button", { name: "Delete", exact: true }).click();
  const deleteGoalCall = await captureCall(owner, () => owner.getByRole("alertdialog").getByRole("button", { name: "Delete goal" }).click());
  await owner.waitForURL((u) => u.pathname === "/");
  const initiativeId = await createInitiative(owner, { Title: "Help center search", Goal: { select: "Cut support tickets by a third" } });
  const briefId = await createBrief(owner, initiativeId, "Search that answers billing questions");
  await saveBody(owner, BRIEF_BODY);
  await expect(owner.getByTestId("brief-version")).toHaveText("Version 2");
  await owner.getByTestId("readiness").getByRole("button", { name: "Ready", exact: true }).click();
  await expect(owner.getByTestId("vote-tally")).toHaveText("1 ready · 0 not ready");
  const discussion = owner.getByTestId("discussion");
  await discussion.getByLabel("Comment").fill("Owner's note on scope.");
  await discussion.getByRole("button", { name: "Comment", exact: true }).click();
  const ownerComment = discussion.getByTestId("comment").filter({ hasText: "Owner's note on scope." });
  await ownerComment.getByRole("button", { name: "Edit" }).click();
  await discussion.getByLabel("Edit comment").fill("Owner's note on scope, edited.");
  const editCall = await captureCall(owner, () => discussion.getByRole("button", { name: "Save" }).click());
  await expect(discussion.getByTestId("comment-body")).toHaveText("Owner's note on scope, edited.");
  await owner.getByTestId("versions").getByTestId("version-row").filter({ hasText: "v1" }).getByRole("button", { name: "Restore" }).click();
  const restoreCall = await captureCall(owner, () => owner.getByRole("alertdialog").getByRole("button", { name: "Restore" }).click());
  await expect(owner.getByTestId("brief-version")).toHaveText("Version 3");

  // One member can't change another's comment, goal, version history or vote.
  const edit = await replay(runtime, editCall, "member", { "Owner's note on scope, edited.": "Rewritten by someone else" });
  expect(edit.text).toContain("You can only edit your own comments.");
  const del = await replay(runtime, deleteGoalCall, "member", { [throwaway]: goalId });
  expect(del.text).toContain("Only the goal's creator, its owner or an admin can delete it.");
  const restore = await replay(runtime, restoreCall, "member");
  expect(restore.text).toContain("Only the brief's author or an admin can restore a version.");

  await memberPage.goto(`/briefs/${briefId}`);
  await expect(memberPage.getByTestId("comment-body")).toHaveText("Owner's note on scope, edited.");
  await expect(memberPage.getByTestId("comment").getByRole("button", { name: "Edit" })).toHaveCount(0);
  await expect(memberPage.getByTestId("comment").getByRole("button", { name: "Delete" })).toHaveCount(0);
  await expect(memberPage.getByTestId("brief-version")).toHaveText("Version 3");
  await expect(memberPage.getByRole("button", { name: "Restore" })).toHaveCount(0);
  await expect(memberPage.getByRole("button", { name: "Delete", exact: true })).toHaveCount(0);
  await memberPage.getByTestId("readiness").getByRole("button", { name: "Not ready" }).click();
  await expect(memberPage.getByTestId("vote-tally")).toHaveText("1 ready · 1 not ready");
  await memberPage.goto(`/goals/${goalId}`);
  await expect(memberPage.getByRole("heading", { level: 1 })).toHaveText("Cut support tickets by a third");
  await expect(memberPage.getByRole("button", { name: "Delete", exact: true })).toHaveCount(0);

  // Admin-only: changing roles.
  await memberPage.goto("/team");
  await expect(memberPage.getByTestId("member-row")).toHaveCount(2);
  await expect(memberPage.getByLabel("Role of member@example.test")).toHaveCount(0);
  await owner.goto("/team");
  const roleCall = await captureCall(owner, () => owner.getByLabel("Role of member@example.test").selectOption("reviewer"));
  await expect(owner.getByLabel("Role of member@example.test")).toHaveValue("reviewer");
  const promote = await replay(runtime, roleCall, "member", { reviewer: "creator" });
  expect(promote.text).toContain("Only an admin can do this.");

  // A reviewer reads and comments but can't create or vote.
  await owner.goto("/");
  await owner.getByTestId("new-goal").click();
  const createCall = await captureCall(owner, () => submitDialog(owner, { Title: "Owner's second goal" }, "Create goal"));
  const create = await replay(runtime, createCall, "member", { "Owner's second goal": "Reviewer goal" });
  expect(create.text).toContain("Reviewers can read and comment, but not change this.");
  await memberPage.goto("/");
  await expect(memberPage.getByTestId("goal-row").first()).toBeVisible();
  await expect(memberPage.getByText("Reviewer goal")).toHaveCount(0);
  await expect(memberPage.getByTestId("new-goal")).toHaveCount(0);
  await memberPage.goto(`/briefs/${briefId}`);
  await expect(memberPage.getByTestId("readiness").getByRole("button", { name: "Ready", exact: true })).toHaveCount(0);
  await expect(memberPage.getByTestId("edit-brief")).toHaveCount(0);
  await memberPage.getByTestId("discussion").getByLabel("Comment").fill("Reviewer question: does this cover refunds?");
  await memberPage.getByTestId("discussion").getByRole("button", { name: "Comment", exact: true }).click();
  await expect(memberPage.getByTestId("comment-body").filter({ hasText: "does this cover refunds?" })).toBeVisible();

  // Outsiders and anonymous callers get nothing; unknown ids are 404 for members.
  for (const path of [`/api/briefs/${briefId}/export`, `/briefs/${briefId}`, `/goals/${goalId}`]) {
    expect((await runtime.fetch(path)).status, `anonymous ${path}`).not.toBe(200);
    const outsider = await runtime.fetch(path, { role: "outsider" });
    expect(outsider.status, `outsider ${path}`).not.toBe(200);
    expect(await outsider.text()).not.toContain("Search that answers billing questions");
  }
  expect((await runtime.fetch(`/api/briefs/${briefId}/export`, { role: "member" })).status).toBe(200);
  expect((await runtime.fetch(`/api/briefs/unknown/export`, { role: "member" })).status).toBe(404);
  expect((await runtime.fetch(`/files/unknown`, { role: "member" })).status).toBe(404);
  const upload = await runtime.fetch(`/api/briefs/${briefId}/files`, { method: "POST" });
  expect(upload.status).not.toBe(201);
} finally {
  await runtime.close();
}
