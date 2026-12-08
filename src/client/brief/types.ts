import type { getBrief } from "@/serverFunctions/briefs";

export type BriefData = Awaited<ReturnType<typeof getBrief>>;
