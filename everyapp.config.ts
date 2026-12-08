import { defineEveryApp } from "@every-app/sdk";

export default defineEveryApp({
  id: "delivery-planner",
  name: "Delivery Planner",
  description:
    "Plan from goals to shipped work: goals with metrics, initiatives, versioned briefs with team sign-off, and task plans for coding agents.",
  icon: "/icon.svg",
  access: "everyone",
  resources: {
    d1: ["DB"],
    // Files attached to briefs.
    r2: ["files"],
  },
  capabilities: {
    members: { access: "read", why: "Lets you pick owners and assignees and mention teammates." },
  },
  // Only the optional AI feature calls this provider, with the one model below.
  providers: [
    {
      id: "openrouter",
      why: "Drafts briefs, suggests edits and generates plans.",
      docs: "https://openrouter.ai/keys",
    },
  ],
  ai: { models: ["openai/gpt-4o-mini"] },
  features: {
    ai: {
      name: "AI drafting",
      why: "Drafts briefs, suggests section edits and generates plans from agreed briefs.",
      providers: ["openrouter"],
    },
  },
});
