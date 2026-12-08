import { useRouter, useRouterState } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

export interface Person {
  id: string;
  email: string;
  name: string;
  role: "creator" | "reviewer";
}
export interface Session {
  me: { id: string; email: string; role: "creator" | "reviewer"; admin: boolean; canWrite: boolean };
  people: Person[];
}

/** The signed-in member and the team, from the root loader. */
export function useSession(): Session {
  return useRouterState({
    select: (state) => (state.matches[0]?.loaderData as { session: Session }).session,
  });
}

export function usePeople() {
  const { people } = useSession();
  const nameOf = (id: string | null | undefined) =>
    id ? (people.find((p) => p.id === id)?.name ?? "Former member") : "Unassigned";
  return { people, nameOf };
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) {
    try {
      const issues = JSON.parse(error.message) as { message?: string }[];
      if (Array.isArray(issues) && issues[0]?.message) return issues[0].message;
    } catch {
      // Not a validation error.
    }
    return error.message;
  }
  return "That didn't work. Try again.";
}

/** Runs a change, then reloads the page's data; a refusal shows as a toast. */
export function useAction() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  async function run<T>(work: () => Promise<T>, success?: string): Promise<T | undefined> {
    setPending(true);
    try {
      const result = await work();
      await router.invalidate();
      if (success) toast.success(success);
      return result;
    } catch (error) {
      toast.error(errorMessage(error));
      return undefined;
    } finally {
      setPending(false);
    }
  }
  return { run, pending };
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso);
  return d.toLocaleDateString("en", { year: "numeric", month: "short", day: "numeric", timeZone: iso.length === 10 ? "UTC" : undefined });
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}
