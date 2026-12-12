# Deep oxblood film stock and harmonized category inks

Date: 2026-12-12

The page runs on one film stock at three exposures along OKLCH hue 14 degrees: the landing maroon (`--color-landing`), the raised surface (`--color-ink-2`), and the deep oxblood archive ground (`--color-ink`). Before this change, the landing maroon cut into warm coffee-brown (`hue 60deg`) for the archive and footer, which read like two unrelated sites joined together. All neutral text steps (`--color-bone`, `--color-bone-dim`, and `--color-smoke`) now share one Crisp Alabaster hue (`55deg` at low chroma) so headers, row titles, notes, and metadata sit in cohesion without yellow glare or competing tints. Category spines use an eight-slot harmonized editorial print ink palette (`--color-cat-01` through `--color-cat-08`) instead of clipped signal red, teal, and rust. Every ink stays inside the sRGB gamut (the standard browser color range), separates from neighbors by at least 19 degrees of hue, passes WCAG AA readability on `--color-ink`, and passes WCAG AA with `--color-ink` text multiplied over cream ticket paper.

## Considered Options

- Keep warm coffee-brown ink (`hue 60deg`) with four bright spines. Rejected because the shift from maroon to brown broke visual flow, and pure `#ff0000` signal red clashed with the darkroom mood.
- Maroon to wine-noir neutral ground. Rejected because deep oxblood at hue 14 degrees kept stronger warmth and cohesion with the Prelude.
- Maroon to warm archival paper light archive. Rejected because the Curator chose Tactile Darkroom Cinema (dark ground with physical cream paper tickets standing out against it).
- Single gold accent with geometric marks for Categories. Rejected because distinct editorial ink colors make Categories faster to scan as the Archive grows beyond four groups.

## Consequences

- `src/app/globals.css`, `src/lib/reelTokens.ts`, `src/app/layout.tsx`, and `src/app/manifest.ts` now share the hue 14 degree oxblood ground and the eight-ink category system.
- `SectionPaletteBoard.tsx` and its temporary block in `Footer.tsx` are deleted because the palette direction is settled.
- `getCategorySpine(index)` in `src/lib/reelTokens.ts` assigns harmonized inks to Categories 05 and above when dynamic Categories arrive from Supabase.
- `TitleCard` keeps its existing local tokens until the dedicated Hero redesign replaces it.
