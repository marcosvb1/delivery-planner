import { sql } from "drizzle-orm";
import {
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

const now = sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`;
const createdAt = () => text("created_at").notNull().default(now);

/** One row per Gateway user, created the first time they open the app. */
export const appUsers = sqliteTable("app_users", {
  id: text("id").primaryKey(),
  orgId: text("org_id").notNull(),
  email: text("email").notNull(),
  role: text("role", { enum: ["creator", "reviewer"] })
    .notNull()
    .default("creator"),
  createdAt: createdAt(),
});

export const goals = sqliteTable(
  "goals",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    framework: text("framework").notNull(),
    ownerId: text("owner_id").notNull(),
    targetDate: text("target_date"),
    status: text("status").notNull().default("on_track"),
    health: text("health").notNull().default("healthy"),
    confidence: integer("confidence").notNull().default(50),
    createdBy: text("created_by").notNull(),
    createdAt: createdAt(),
    updatedAt: text("updated_at").notNull().default(now),
  },
  (t) => [index("goals_org").on(t.orgId)],
);

export const metrics = sqliteTable("metrics", {
  id: text("id").primaryKey(),
  goalId: text("goal_id").notNull(),
  name: text("name").notNull(),
  unit: text("unit").notNull().default(""),
  target: real("target").notNull(),
  createdAt: createdAt(),
});

export const metricResults = sqliteTable(
  "metric_results",
  {
    id: text("id").primaryKey(),
    metricId: text("metric_id").notNull(),
    period: text("period").notNull(),
    target: real("target").notNull(),
    actual: real("actual").notNull(),
    recordedBy: text("recorded_by").notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("metric_results_period").on(t.metricId, t.period)],
);

export const initiatives = sqliteTable(
  "initiatives",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id").notNull(),
    goalId: text("goal_id"),
    title: text("title").notNull(),
    summary: text("summary").notNull().default(""),
    ownerId: text("owner_id").notNull(),
    status: text("status").notNull().default("proposed"),
    createdBy: text("created_by").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("initiatives_org").on(t.orgId), index("initiatives_goal").on(t.goalId)],
);

export const briefs = sqliteTable(
  "briefs",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id").notNull(),
    initiativeId: text("initiative_id").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    status: text("status").notNull().default("draft"),
    authorId: text("author_id").notNull(),
    version: integer("version").notNull().default(1),
    createdAt: createdAt(),
    updatedAt: text("updated_at").notNull().default(now),
  },
  (t) => [index("briefs_org").on(t.orgId), index("briefs_initiative").on(t.initiativeId)],
);

export const briefVersions = sqliteTable(
  "brief_versions",
  {
    briefId: text("brief_id").notNull(),
    version: integer("version").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    savedBy: text("saved_by").notNull(),
    note: text("note"),
    savedAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.briefId, t.version] })],
);

export const briefContext = sqliteTable("brief_context", {
  id: text("id").primaryKey(),
  briefId: text("brief_id").notNull(),
  kind: text("kind", { enum: ["url", "file"] }).notNull(),
  label: text("label").notNull(),
  url: text("url"),
  objectKey: text("object_key"),
  contentType: text("content_type"),
  size: integer("size"),
  notes: text("notes").notNull().default(""),
  addedBy: text("added_by").notNull(),
  createdAt: createdAt(),
});

export const votes = sqliteTable(
  "votes",
  {
    briefId: text("brief_id").notNull(),
    userId: text("user_id").notNull(),
    ready: integer("ready", { mode: "boolean" }).notNull(),
    note: text("note").notNull().default(""),
    updatedAt: text("updated_at").notNull().default(now),
  },
  (t) => [primaryKey({ columns: [t.briefId, t.userId] })],
);

export const concerns = sqliteTable("concerns", {
  id: text("id").primaryKey(),
  briefId: text("brief_id").notNull(),
  body: text("body").notNull(),
  raisedBy: text("raised_by").notNull(),
  resolvedBy: text("resolved_by"),
  resolvedAt: text("resolved_at"),
  createdAt: createdAt(),
});

export const comments = sqliteTable("comments", {
  id: text("id").primaryKey(),
  briefId: text("brief_id").notNull(),
  /** Set on a reply: the main-thread comment whose branch it is in. */
  parentId: text("parent_id"),
  /** Set on a summary posted when a branch is resolved: the branch's root. */
  summaryOf: text("summary_of"),
  authorId: text("author_id").notNull(),
  body: text("body").notNull(),
  mentions: text("mentions", { mode: "json" }).$type<string[]>().notNull().default([]),
  resolvedAt: text("resolved_at"),
  editedAt: text("edited_at"),
  createdAt: createdAt(),
});

export const suggestions = sqliteTable("suggestions", {
  id: text("id").primaryKey(),
  briefId: text("brief_id").notNull(),
  section: text("section").notNull(),
  request: text("request").notNull(),
  proposed: text("proposed").notNull(),
  status: text("status", { enum: ["pending", "accepted", "rejected"] })
    .notNull()
    .default("pending"),
  requestedBy: text("requested_by").notNull(),
  createdAt: createdAt(),
});

export const plans = sqliteTable("plans", {
  id: text("id").primaryKey(),
  briefId: text("brief_id").notNull().unique(),
  sourceVersion: integer("source_version").notNull(),
  nextKey: integer("next_key").notNull().default(1),
  createdBy: text("created_by").notNull(),
  createdAt: createdAt(),
});

export const tasks = sqliteTable(
  "tasks",
  {
    id: text("id").primaryKey(),
    planId: text("plan_id").notNull(),
    parentId: text("parent_id"),
    key: text("key").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    assigneeId: text("assignee_id"),
    status: text("status").notNull().default("todo"),
    position: integer("position").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("tasks_plan").on(t.planId)],
);

export const criteria = sqliteTable("criteria", {
  id: text("id").primaryKey(),
  taskId: text("task_id").notNull(),
  text: text("text").notNull(),
  met: integer("met", { mode: "boolean" }).notNull().default(false),
  position: integer("position").notNull(),
});

/** Small app-wide values, such as when the AI provider was last checked. */
export const appState = sqliteTable("app_state", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: text("updated_at").notNull().default(now),
});
