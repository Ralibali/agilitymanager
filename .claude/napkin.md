# Napkin Runbook

## Curation Rules
- Re-prioritize on every read.
- Keep recurring, high-value notes only.
- Max 10 items per category.
- Each item includes date + "Do instead".

## Execution & Validation (Highest Priority)
1. **[2026-12-27] Playwright's own Chromium is missing in a cloud session**
   Do instead: point `launchOptions.executablePath` to `/usr/bin/google-chrome` in a temporary config.
2. **[2026-12-27] Vite fails with EAFNOSUPPORT on `::` in a cloud session**
   Do instead: start it with `--host 127.0.0.1`.

## Domain Behavior Guardrails
1. **[2026-12-27] Old courses keep the rules they were drawn with**
   Do instead: never switch `ruleSetId` on load for saved or imported courses. Library templates are new courses and use `getNewCourseRuleSetId`.
2. **[2026-12-27] Default rules depend on today's date**
   Do instead: set the clock in tests that touch rules.
3. **[2026-12-27] Library courses must pass every selectable agility rule edition**
   Do instead: after moving an obstacle in `templates.ts`, run `courseBank.test.ts`.
