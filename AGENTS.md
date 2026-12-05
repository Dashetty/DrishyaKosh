<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Project rules

- Always use the `simple-english` skill for all chat replies and document writing.
- Never remove existing content, branded display type, typography treatments, named labels, category colours, icons, or other recognisable design elements during a refactor unless the user explicitly asks for that change. If a change seems to require removal, stop and ask first.
- Preserve explicit branded-font utilities in markup, such as `font-display`, when moving or restructuring elements. Do not rely only on a CSS class to carry that intent.
- When an asset is needed (image, texture, logo, audio), ask for it with the
  exact spec up front: pixel size, aspect ratio, format, and whether it needs
  transparency. Do not guess a size or accept a file that does not match the
  slot. The owner will deliver to spec when asked.
- The assistant cannot view images. When a task depends on how an image looks,
  say so and hand the visual judgement to the owner or to an agent that can see.
