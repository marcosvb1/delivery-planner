# Delivery Planner

A shared planning space for product teams: set goals and track their metrics, group work into initiatives, write versioned briefs the team signs off on, and turn each brief into a task plan a coding agent can pick up.

Inspired by https://tryhamster.com

Built with [oss.new](https://oss.new) for [EveryApp](https://github.com/every-app/every-app).

## Features

- Create goals with a framework, owner, target date, status, health and confidence, add metrics, and record target and actual per period.
- Create initiatives, link each to a goal, and see their briefs and delivery progress.
- Write briefs in Markdown with numbered versions, compare and restore versions, and attach links and files.
- Vote on a brief's readiness, raise and resolve concerns, and discuss in threads with replies, summaries and @mentions.
- Turn a brief into a plan of ordered tasks and subtasks with assignees, statuses and acceptance criteria.
- With an AI provider set up, draft briefs, request section edits for the author to accept or reject, and generate plan tasks.
- Export a brief and its plan as Markdown or JSON at `/api/briefs/<id>/export`, or copy it from the plan page.

Left out: accounts and sign-in, which your Gateway handles; billing and plan limits; hosted coding agents; the CLI and MCP server; tracker, chat and design-tool integrations; live co-editing; research and automation agents; multiple teams; email notifications.

## Setup

```sh
pnpm install
pnpm dev            # run locally behind the dev Gateway
pnpm test           # unit tests
pnpm run deploy     # deploy to your Cloudflare account behind your Gateway
```

Or install a release with `pnpm everyapp install <repository url>`. R2 must be enabled on the Cloudflare account for file attachments.

There are no secrets or settings. Optional: the AI feature uses the Gateway's OpenRouter provider (`pnpm everyapp provider add openrouter`); without it the AI buttons are hidden. The `members` capability fills owner, assignee and mention lists with the whole organization.

Coding agents read the export route with a Gateway personal access token: `curl -H "Authorization: Bearer epat_…" https://<app host>/api/briefs/<id>/export`.

## Limitations

- Everyone starts as a creator; an admin makes people reviewers on the Team page.
- Without the `members` capability, only people who have opened the app can be picked or mentioned.
- Editing is one person at a time per brief: a save on top of someone else's newer version is refused, and you reload to continue.
- The AI provider and live deployment were not exercised by the local checks.
