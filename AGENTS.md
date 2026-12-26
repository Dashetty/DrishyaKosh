<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Project rules

- Always follow ISO 24495-1:2023 (Plain Language) for every chat reply and explanation. Use short sentences, everyday words, clear structure, and zero unexplained technical jargon so the owner can read and decide fast.
- Never remove existing content, branded display type, typography treatments, named labels, category colours, icons, or other recognisable design elements during a refactor unless the user explicitly asks for that change. If a change seems to require removal, stop and ask first.
- Preserve explicit branded-font utilities in markup, such as `font-display`, when moving or restructuring elements. Do not rely only on a CSS class to carry that intent.
- When an asset is needed (image, texture, logo, audio), ask for it with the
  exact spec up front: pixel size, aspect ratio, format, and whether it needs
  transparency. Do not guess a size or accept a file that does not match the
  slot. The owner will deliver to spec when asked.
- If the assistant cannot view images, say so and hand the visual judgement to
  the owner or to an agent that can see. Do not guess how an image looks.
- When you delete a component or a screen, grep its name across `src/`, `docs/`,
  `scripts/`, `README.md`, `CONTEXT.md` and `public/` in the same commit. The
  doc drift is never the original mistake — it is the deletion that forgot to
  look sideways.
- No handoff docs. State that decays goes in `CONTEXT.md`, an ADR, or `plans/`.
  A scratch file must be deleted when its work lands.
- A gate must inspect the code it gates. No `ignoreFiles` or `ignorePatterns`
  that cover `src/`.
- Tests: no `waitForLoadState("networkidle")`, no `waitForTimeout` outside a
  negative assertion, and no test disabled in `playwright.config.ts` (ADR-0021).
- Never commit a raw asset to `public/` that `src/` does not reference. Sources
  go to a gitignored folder; delivery files go to `public/`.
- If you need any tool, skill, or setup added or removed at any point, tell the
  owner right away. The owner and assistant work in sync.
- When a conversation gets long enough to waste tokens or need compaction, tell
  the user right away to run `/compact` or switch to a fresh chat (after
  updating `CONTEXT.md`) so they get the best output and protect their quota.
- During fast UI tweaks, run only the affected Playwright spec; run the full
  Playwright suite before committing.
