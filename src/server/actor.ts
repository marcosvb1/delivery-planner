import { isAdmin, listMembers, type EveryAppUser } from "@every-app/sdk/server";
import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { appUsers } from "@/db/schema";

export interface Actor {
  id: string;
  orgId: string;
  email: string;
  role: "creator" | "reviewer";
  admin: boolean;
  /** Creators and admins write goals, initiatives, briefs and plans and vote. */
  canWrite: boolean;
}

/** The caller's own row, created on first sight; the email always comes from the identity. */
export async function actorFor(user: EveryAppUser): Promise<Actor> {
  const [row] = await db
    .insert(appUsers)
    .values({ id: user.id, orgId: user.orgId, email: user.email })
    .onConflictDoUpdate({
      target: appUsers.id,
      set: { email: user.email, orgId: user.orgId },
    })
    .returning();
  const admin = isAdmin(user);
  const role = row!.role;
  return {
    id: user.id,
    orgId: user.orgId,
    email: user.email,
    role,
    admin,
    canWrite: admin || role === "creator",
  };
}

export class Refused extends Error {
  constructor(message: string) {
    super(message);
    this.name = "Refused";
  }
}

export function requireWriter(actor: Actor): void {
  if (!actor.canWrite) throw new Refused("Reviewers can read and comment, but not change this.");
}

export function requireAdmin(actor: Actor): void {
  if (!actor.admin) throw new Refused("Only an admin can do this.");
}

export function notFound(what: string): never {
  throw new Refused(`That ${what} doesn't exist.`);
}

export interface Person {
  id: string;
  email: string;
  name: string;
  role: "creator" | "reviewer";
}

/**
 * Everyone who can be an owner, assignee or mention: the organization's
 * members from the Gateway, plus anyone who has opened the app. A refused
 * members call leaves the second list.
 */
export async function listPeople(orgId: string): Promise<Person[]> {
  const rows = await db
    .select()
    .from(appUsers)
    .where(eq(appUsers.orgId, orgId));
  const byId = new Map<string, Person>(
    rows.map((row) => [
      row.id,
      { id: row.id, email: row.email, name: nameOf(row.email), role: row.role },
    ]),
  );
  try {
    const { members } = await listMembers({ env });
    for (const member of members) {
      const known = byId.get(member.id);
      byId.set(member.id, {
        id: member.id,
        email: member.email,
        name: member.name || nameOf(member.email),
        role: known?.role ?? "creator",
      });
    }
  } catch {
    // The members capability isn't available: people who opened the app.
  }
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export async function isPerson(orgId: string, id: string): Promise<boolean> {
  const people = await listPeople(orgId);
  return people.some((person) => person.id === id);
}

export async function setRole(
  actor: Actor,
  input: { userId: string; role: "creator" | "reviewer" },
): Promise<void> {
  requireAdmin(actor);
  const people = await listPeople(actor.orgId);
  const person = people.find((p) => p.id === input.userId);
  if (!person) notFound("member");
  await db
    .insert(appUsers)
    .values({ id: person.id, orgId: actor.orgId, email: person.email, role: input.role })
    .onConflictDoUpdate({
      target: appUsers.id,
      set: { role: input.role },
      setWhere: eq(appUsers.orgId, actor.orgId),
    });
}

function nameOf(email: string): string {
  return email.split("@")[0] ?? email;
}
