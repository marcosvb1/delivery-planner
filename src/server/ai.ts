import { aiBaseUrl, createGatewayFetch, gatewayRefusal, refusalFromError } from "@every-app/sdk/server";
import { env } from "cloudflare:workers";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { appState, briefContext, suggestions } from "@/db/schema";
import { BRIEF_SECTIONS, briefTemplate } from "@/lib/labels";
import { replaceSection, sectionText } from "@/lib/sections";
import { type Actor, notFound, Refused, requireWriter } from "./actor";
import { isAuthorOrAdmin, loadBrief, writeVersion } from "./briefs";
import { addTask, createPlan, getPlanByBrief } from "./plans";

/** The one model the app asks the Gateway's OpenRouter route for (everyapp.config.ts ai.models). */
export const MODEL = "openai/gpt-4o-mini";
const PROVIDER = "openrouter";
const PROBE_KEY = "ai_available";
const RECHECK_ON_MS = 10 * 60_000;
const RECHECK_OFF_MS = 60_000;

export const draftInput = z.object({
  briefId: z.string(),
  baseVersion: z.number().int(),
  description: z.string().trim().min(1, "Describe what the brief is about").max(4000),
});
export const suggestInput = z.object({
  briefId: z.string(),
  section: z.string().trim().min(1).max(100),
  request: z.string().trim().min(1, "Say what should change").max(2000),
});
export const decideInput = z.object({ id: z.string(), accept: z.boolean() });

class AiOff extends Refused {
  constructor() {
    super("AI isn't set up for this app.");
  }
}

async function chat(messages: { role: "system" | "user"; content: string }[], maxTokens: number, json = false) {
  let response: Response;
  try {
    response = await createGatewayFetch({ env })(`${aiBaseUrl(PROVIDER)}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        messages,
        max_tokens: maxTokens,
        ...(json ? { response_format: { type: "json_object" } } : {}),
      }),
    });
  } catch (error) {
    if (refusalFromError(error)) {
      await remember(false);
      throw new AiOff();
    }
    throw error;
  }
  if (!response.ok) {
    const refusal = await gatewayRefusal(response);
    if (refusal || response.status === 401 || response.status === 403 || response.status === 503) {
      await remember(false);
      throw new AiOff();
    }
    throw new Refused("The AI provider didn't answer. Try again in a moment.");
  }
  await remember(true);
  const data = (await response.json()) as { choices?: { message?: { content?: string } }[] };
  return data.choices?.[0]?.message?.content?.trim() ?? "";
}

async function remember(available: boolean) {
  await db
    .insert(appState)
    .values({ key: PROBE_KEY, value: available ? "on" : "off" })
    .onConflictDoUpdate({
      target: appState.key,
      set: { value: available ? "on" : "off", updatedAt: new Date().toISOString() },
    });
}

/**
 * Whether the AI controls show. The Gateway has no status call for an AI
 * provider, so the app asks for one token now and then and keeps the answer.
 */
export async function aiAvailable(): Promise<boolean> {
  const [row] = await db.select().from(appState).where(eq(appState.key, PROBE_KEY));
  if (row) {
    const age = Date.now() - Date.parse(row.updatedAt);
    if (age < (row.value === "on" ? RECHECK_ON_MS : RECHECK_OFF_MS)) return row.value === "on";
  }
  try {
    await chat([{ role: "user", content: "Reply with OK." }], 1);
    return true;
  } catch {
    await remember(false);
    return false;
  }
}

const SYSTEM =
  "You help a product team write briefs: short Markdown documents that say what to build and why. Be concrete and brief. Never invent facts the notes don't support; list unknowns under Open questions.";

export async function draftBrief(actor: Actor, input: z.infer<typeof draftInput>) {
  requireWriter(actor);
  const brief = await loadBrief(actor, input.briefId);
  const links = await db
    .select({ label: briefContext.label, url: briefContext.url, notes: briefContext.notes })
    .from(briefContext)
    .where(and(eq(briefContext.briefId, brief.id), eq(briefContext.kind, "url")));
  const context = links
    .map((l) => `- ${l.label} (${l.url})${l.notes ? `: ${l.notes}` : ""}`)
    .join("\n");
  const body = await chat(
    [
      { role: "system", content: SYSTEM },
      {
        role: "user",
        content: `Write a brief titled "${brief.title}". Use exactly these level-2 headings in order: ${BRIEF_SECTIONS.join(", ")}. Output only the Markdown body, starting with "## Problem".\n\nWhat it is about:\n${input.description}\n\nLinked context:\n${context || "(none)"}`,
      },
    ],
    1500,
  );
  if (!body) throw new Refused("The AI returned nothing. Try again.");
  const cleaned = body.replace(/^```(?:markdown)?\s*|\s*```$/g, "");
  return writeVersion(actor, brief.id, input.baseVersion, brief.title, cleaned.includes("## ") ? cleaned : `${briefTemplate()}\n${cleaned}`, "AI draft");
}

export async function suggestEdit(actor: Actor, input: z.infer<typeof suggestInput>) {
  requireWriter(actor);
  const brief = await loadBrief(actor, input.briefId);
  const current = sectionText(brief.body, input.section);
  const proposed = await chat(
    [
      { role: "system", content: SYSTEM },
      {
        role: "user",
        content: `Here is the "${input.section}" section of the brief "${brief.title}":\n\n${current || "(empty)"}\n\nRewrite it as asked: ${input.request}\n\nOutput only the new section text, without its heading.\n\nThe whole brief, for context:\n${brief.body}`,
      },
    ],
    1000,
  );
  if (!proposed) throw new Refused("The AI returned nothing. Try again.");
  const id = crypto.randomUUID();
  await db.insert(suggestions).values({
    id,
    briefId: brief.id,
    section: input.section,
    request: input.request,
    proposed: proposed.replace(/^##\s+.*\n+/, ""),
    requestedBy: actor.id,
  });
  return { id };
}

export async function decideSuggestion(actor: Actor, input: z.infer<typeof decideInput>) {
  const [suggestion] = await db.select().from(suggestions).where(eq(suggestions.id, input.id));
  if (!suggestion) notFound("suggestion");
  const brief = await loadBrief(actor, suggestion.briefId);
  if (!isAuthorOrAdmin(actor, brief)) throw new Refused("Only the brief's author can accept or reject a suggestion.");
  if (suggestion.status !== "pending") throw new Refused("This suggestion was already decided.");
  if (input.accept) {
    await writeVersion(
      actor,
      brief.id,
      brief.version,
      brief.title,
      replaceSection(brief.body, suggestion.section, suggestion.proposed),
      `Accepted a suggestion for ${suggestion.section}`,
    );
  }
  await db
    .update(suggestions)
    .set({ status: input.accept ? "accepted" : "rejected" })
    .where(eq(suggestions.id, input.id));
  return { ok: true };
}

const generated = z.object({
  tasks: z
    .array(
      z.object({
        title: z.string().min(1),
        description: z.string().default(""),
        acceptance: z.array(z.string()).default([]),
        subtasks: z
          .array(z.object({ title: z.string().min(1), description: z.string().default(""), acceptance: z.array(z.string()).default([]) }))
          .default([]),
      }),
    )
    .min(1),
});

export async function generatePlan(actor: Actor, briefId: string) {
  requireWriter(actor);
  const brief = await loadBrief(actor, briefId);
  if (brief.status !== "agreed") throw new Refused("Mark the brief as agreed before generating its plan.");
  const text = await chat(
    [
      { role: "system", content: SYSTEM },
      {
        role: "user",
        content: `Break this brief into an ordered implementation plan for a coding agent. Answer with JSON only: {"tasks":[{"title":"","description":"","acceptance":[""],"subtasks":[{"title":"","description":"","acceptance":[""]}]}]}. 3 to 8 tasks, each with 1 to 4 testable acceptance criteria.\n\n# ${brief.title}\n\n${brief.body}`,
      },
    ],
    3000,
    true,
  );
  let parsed: z.infer<typeof generated>;
  try {
    parsed = generated.parse(JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, "")));
  } catch {
    throw new Refused("The AI's plan couldn't be read. Try again.");
  }
  const existing = await getPlanByBrief(actor, briefId);
  const planId = existing.plan?.id ?? (await createPlan(actor, briefId)).id;
  for (const task of parsed.tasks.slice(0, 20)) {
    const { id } = await addTask(
      actor,
      { planId, parentId: null, title: task.title.slice(0, 300), description: task.description, assigneeId: null },
      task.acceptance,
    );
    for (const sub of task.subtasks.slice(0, 10)) {
      await addTask(
        actor,
        { planId, parentId: id, title: sub.title.slice(0, 300), description: sub.description, assigneeId: null },
        sub.acceptance,
      );
    }
  }
  return { planId };
}
