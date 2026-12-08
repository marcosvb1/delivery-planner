import { describe, expect, it } from "vitest";
import { diffLines } from "./diff";
import { handoffMarkdown } from "./handoff";
import { briefTemplate } from "./labels";
import { headings, replaceSection, sectionText } from "./sections";

describe("sections", () => {
  it("replaces one section and keeps the rest", () => {
    const body = briefTemplate();
    const next = replaceSection(body, "Goals", "Ship it.");
    expect(sectionText(next, "Goals")).toBe("Ship it.");
    expect(headings(next)).toEqual(["Problem", "Goals", "Requirements", "Open questions"]);
  });
  it("appends a missing section", () => {
    expect(sectionText(replaceSection("## Problem\n\nx\n", "Risks", "y"), "Risks")).toBe("y");
  });
});

describe("diffLines", () => {
  it("marks added and removed lines", () => {
    expect(diffLines("a\nb\nc", "a\nc\nd")).toEqual([
      { kind: "same", text: "a" },
      { kind: "removed", text: "b" },
      { kind: "same", text: "c" },
      { kind: "added", text: "d" },
    ]);
  });
});

describe("handoffMarkdown", () => {
  it("lists tasks, subtasks and criteria", () => {
    const md = handoffMarkdown({
      id: "b",
      title: "Search",
      status: "agreed",
      version: 2,
      body: "## Problem\n\nSlow.",
      plan: {
        sourceVersion: 2,
        tasks: [
          {
            key: "T-1",
            title: "Index",
            description: "",
            status: "done",
            assignee: null,
            criteria: [{ text: "Fast", met: true }],
            subtasks: [
              { key: "T-2", title: "Schema", description: "", status: "todo", assignee: null, criteria: [], subtasks: [] },
            ],
          },
        ],
      },
    });
    expect(md).toContain("- [x] T-1 Index [Done]");
    expect(md).toContain("  - [x] Fast");
    expect(md).toContain("  - [ ] T-2 Schema [To do]");
  });
});
