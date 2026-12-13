/**
 * verify-videos — standalone YouTube id checker. NEVER part of the build.
 *
 *   pnpm verify:videos           # checks live Supabase reels if configured, else local seed
 *   pnpm verify:videos --local   # forces checking src/data/videos.ts
 *   pnpm verify:videos --all     # includes archived reels when checking Supabase
 *
 * Checks every video against YouTube's public oEmbed endpoint (existence +
 * embeddability). Prints a table and exits 1 if anything failed.
 */

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = new Set(process.argv.slice(2));
const forceLocal = args.has("--local");
const includeArchived = args.has("--all");

/** Parse .env.local without external packages so standalone runs pick up Supabase keys. */
function loadLocalEnv() {
  const envPath = path.join(root, ".env.local");
  if (!existsSync(envPath)) return {};
  const out = {};
  const lines = readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (key) out[key] = value;
  }
  return out;
}

function getEnv(name, fileEnv) {
  return (process.env[name] ?? fileEnv[name] ?? "").trim();
}

async function loadSupabaseVideos(fileEnv) {
  const url = (
    getEnv("NEXT_PUBLIC_SUPABASE_URL", fileEnv) || getEnv("SUPABASE_URL", fileEnv)
  ).replace(/\/+$/, "");
  const secretKey =
    getEnv("SUPABASE_SECRET_KEY", fileEnv) || getEnv("SUPABASE_SERVICE_ROLE_KEY", fileEnv);

  if (!url || !secretKey) return null;

  const filter = includeArchived ? "" : "&status=neq.archived";
  const endpoint = `${url}/rest/v1/reels?select=youtube_id,title,catalog_number,status&order=catalog_number.asc${filter}`;

  // Send key on `apikey` only (works for both new sb_secret_ keys and legacy JWT keys).
  const res = await fetch(endpoint, {
    headers: {
      apikey: secretKey,
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(10_000),
  });

  if (!res.ok) {
    throw new Error(`Supabase query failed with HTTP ${res.status}`);
  }

  const rows = await res.json();
  return rows.map((row) => ({
    youtubeId: row.youtube_id,
    title: row.title,
    catalogNumber: row.catalog_number,
    status: row.status,
  }));
}

function loadLocalVideos() {
  const tsSource = execFileSync(
    process.execPath,
    [
      "--experimental-strip-types",
      "-e",
      `const m = await import("file://" + ${JSON.stringify(
        path.join(root, "src/data/videos.ts")
      )}); console.log(JSON.stringify(m.videos));`,
    ],
    { cwd: root, encoding: "utf8" }
  ).toString();

  const videos = JSON.parse(tsSource.trim().split("\n").filter(Boolean).pop());
  return videos.map((v) => ({
    youtubeId: v.youtubeId,
    title: v.title,
    catalogNumber: v.catalogNumber,
    status: "local",
  }));
}

async function checkVideo(video) {
  const url = `https://www.youtube.com/oembed?url=https%3A//www.youtube.com/watch%3Fv%3D${video.youtubeId}&format=json`;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "DrishyaKosh-verify/1.0" },
      signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) {
      const data = await res.json();
      return {
        ok: true,
        line: `  OK    ${video.catalogNumber}  ${video.youtubeId}  [${video.status}]  ${video.title}  →  ${data.title.slice(0, 56)}`,
      };
    }
    return {
      ok: false,
      line: `  FAIL  ${video.catalogNumber}  ${video.youtubeId}  [${video.status}]  ${video.title}  (HTTP ${res.status})`,
    };
  } catch (err) {
    return {
      ok: false,
      line: `  ERR   ${video.catalogNumber}  ${video.youtubeId}  [${video.status}]  ${video.title}  (${err.message})`,
    };
  }
}

const fileEnv = loadLocalEnv();
let source = "src/data/videos.ts";
let videos = null;

if (!forceLocal) {
  videos = await loadSupabaseVideos(fileEnv);
  if (videos) source = "Supabase (public.reels)";
}

if (!videos) {
  videos = loadLocalVideos();
}

if (!Array.isArray(videos) || videos.length === 0) {
  console.error(`No videos found in ${source}`);
  process.exit(1);
}

console.log(`Checking ${videos.length} videos from ${source} against YouTube oEmbed…\n`);

const CONCURRENCY = 4;
const results = [];
for (let i = 0; i < videos.length; i += CONCURRENCY) {
  const batch = videos.slice(i, i + CONCURRENCY);
  const settled = await Promise.all(batch.map(checkVideo));
  results.push(...settled);
}

let failures = 0;
for (const item of results) {
  console.log(item.line);
  if (!item.ok) failures += 1;
}

console.log(
  failures === 0
    ? `\nAll ${videos.length} ids verified.`
    : `\n${failures} of ${videos.length} ids failed — swap them out.`
);
process.exit(failures === 0 ? 0 : 1);
