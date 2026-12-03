#!/usr/bin/env node
/**
 * Static hygiene check for GSAP/Lenis usage. Zero dependencies, no browser.
 * Warns about missing cleanup and client boundaries; errors on Lenis imported
 * into a file that exports page metadata.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

const ROOTS = ["app", "components", "src", "lib"];
const SOURCE = /\.(?:ts|tsx|js|jsx)$/;
const SKIP_DIRS = new Set(["node_modules", ".next"]);

function collect(dir, out = []) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return out; // missing folder is fine
  }
  for (const entry of entries) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) collect(full, out);
    else if (entry.isFile() && SOURCE.test(entry.name)) out.push(full);
  }
  return out;
}

/** Strip // and /* * / comments without touching string contents. */
function stripComments(code) {
  let out = "";
  let quote = null;
  let i = 0;
  while (i < code.length) {
    const ch = code[i];
    const next = code[i + 1];
    if (quote) {
      out += ch;
      if (ch === "\\") {
        out += next ?? "";
        i += 2;
        continue;
      }
      if (ch === quote) quote = null;
      i += 1;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
      out += ch;
      i += 1;
      continue;
    }
    if (ch === "/" && next === "/") {
      i += 2;
      while (i < code.length && code[i] !== "\n") i += 1;
      continue;
    }
    if (ch === "/" && next === "*") {
      i += 2;
      while (i + 1 < code.length && !(code[i] === "*" && code[i + 1] === "/")) {
        i += 1;
      }
      i += 2;
      out += "\n";
      continue;
    }
    out += ch;
    i += 1;
  }
  return out;
}

/** Return the full text of every useEffect/useLayoutEffect call. */
function effectBodies(code) {
  const bodies = [];
  const pattern = /\b(?:useEffect|useLayoutEffect)\s*\(/g;
  let match;
  while ((match = pattern.exec(code))) {
    let depth = 0;
    for (let i = match.index + match[0].length - 1; i < code.length; i += 1) {
      if (code[i] === "(") depth += 1;
      else if (code[i] === ")") {
        depth -= 1;
        if (depth === 0) {
          bodies.push(code.slice(match.index, i + 1));
          pattern.lastIndex = i + 1;
          break;
        }
      }
    }
  }
  return bodies;
}

const GSAP_IMPORT = /(?:from|import)\s*["']gsap(?:\/[^"']*)?["']/;
const LENIS_IMPORT = /(?:from|import)\s*["']lenis(?:\/[^"']*)?["']/;
const CLIENT_DIRECTIVE = /^["']use client["'];?$/;
const CLEANUP =
  /\bgsap\.context\s*\(|\bctx\.revert\s*\(|\.revert\s*\(|\buseGSAP\s*\(/;
const ST_CLEANUP = /\.kill\s*\(|\.revert\s*\(|\buseGSAP\s*\(/;
const METADATA_EXPORT =
  /\bexport\s+(?:const|let|var)\s+metadata\b|\bexport\s+(?:async\s+)?function\s+generateMetadata\b/;

let errors = 0;
let warnings = 0;
const findings = [];

for (const root of ROOTS) {
  for (const file of collect(root)) {
    const code = stripComments(readFileSync(file, "utf8"));
    const messages = [];
    const warn = (text) => {
      messages.push(`WARN ${text}`);
      warnings += 1;
    };
    const error = (text) => {
      messages.push(`ERROR ${text}`);
      errors += 1;
    };

    for (const body of effectBodies(code)) {
      if (/\bgsap\./.test(body) && !CLEANUP.test(code)) {
        warn("gsap.* used in an effect without gsap.context/revert/useGSAP cleanup");
        break;
      }
    }

    if (/\bScrollTrigger\./.test(code) && !ST_CLEANUP.test(code)) {
      warn("ScrollTrigger.* used without kill/revert/useGSAP cleanup");
    }

    if (GSAP_IMPORT.test(code) || LENIS_IMPORT.test(code)) {
      const head = code
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .slice(0, 5);
      if (!head.some((line) => CLIENT_DIRECTIVE.test(line))) {
        warn('gsap/lenis import without "use client" in the first 5 non-empty lines');
      }
    }

    if (LENIS_IMPORT.test(code) && METADATA_EXPORT.test(code)) {
      error("lenis imported into a file that exports metadata or generateMetadata");
    }

    if (messages.length) findings.push({ file: relative(process.cwd(), file), messages });
  }
}

if (findings.length === 0) {
  console.log("No motion hygiene findings.");
} else {
  for (const finding of findings) {
    console.log(finding.file);
    for (const message of finding.messages) console.log(`  ${message}`);
  }
}
console.log(`Summary: ${errors} errors, ${warnings} warnings`);
process.exit(errors > 0 ? 1 : 0);
