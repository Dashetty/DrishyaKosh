# Domain Docs

How the engineering skills should consume this repo's domain documentation when exploring the codebase.

## Before exploring, read these

- **`CONTEXT.md`** at the repo root, or
- **`CONTEXT-MAP.md`** at the repo root if it exists: it points at one `CONTEXT.md` per context. Read each one relevant to the topic.
- **`docs/adr/`**: read ADRs that touch the area you're about to work in. In multi-context repos, also check `src/<context>/docs/adr/` for context-scoped decisions.

If any of these files don't exist, **proceed silently**. Don't flag their absence; don't suggest creating them upfront. The `/domain-modeling` skill (reached via `/grill-with-docs` and `/improve-codebase-architecture`) creates them lazily when terms or decisions actually get resolved.

## File structure

Single-context repo (this repo):

```
/
├── CONTEXT.md
├── docs/adr/
│   ├── 0001-event-sourced-orders.md
│   └── 0002-postgres-for-write-model.md
└── src/
```

Multi-context repo (presence of `CONTEXT-MAP.md` at the root):

```
/
├── CONTEXT-MAP.md
├── docs/adr/                          ← system-wide decisions
└── src/
    ├── ordering/
    │   ├── CONTEXT.md
    │   └── docs/adr/                  ← context-specific decisions
    └── billing/
        ├── CONTEXT.md
        └── docs/adr/
```

## Use the glossary's vocabulary

When your output names a domain concept (in an issue title, a refactor proposal, a hypothesis, a test name), use the term as defined in `CONTEXT.md`. Don't drift to synonyms the glossary explicitly avoids.

If the concept you need isn't in the glossary yet, that's a signal: either you're inventing language the project doesn't use (reconsider) or there's a real gap (note it for `/domain-modeling`).

## Flag ADR conflicts

If your output contradicts an existing ADR, surface it explicitly rather than silently overriding:

> _Contradicts ADR-0007 (event-sourced orders), but worth reopening because…_

## When a decision changes

The code is the source of truth for what the app does. An ADR only adds the why.

When the code moves on from an ADR:

1. Write a new ADR for the decision the code now follows.
2. Name the dropped approach in its **Considered Options** — what it was, and why it went. That is often the only reason to keep the old information at all.
3. Delete the old ADR. Git keeps its history.
4. Fix every citation to the deleted number in `CONTEXT.md`, `README.md`, `src/`, and the surviving ADRs. `plans/archive/` is history; leave it alone.

Delete an ADR that fails this bar — all three must be true:

1. **Hard to reverse**: changing your mind later costs something real.
2. **Surprising without context**: a reader would look at the code and wonder why.
3. **A real trade-off**: genuine alternatives existed and one was picked for a stated reason.

Do not add a **Status** field. It is the field that goes stale: a "Proposed" ADR whose decision has shipped reads as open work, and an agent will act on it. A record that is accepted is simply the record. If a decision needs to be reopened, write a new ADR.
