#!/usr/bin/env node
/**
 * Syncs `src/_data/featureUpdates.json` toolGuides from `engine/src/data/machinaTutorial.js`
 * so the public Feature Updates & Tool Guides page (`/regulum/about/updates/`) always stays
 * in sync with the in-app Caudex Machina Guided Tour.
 *
 * Usage:
 *   npm run updates:sync
 *   node scripts/sync-feature-updates.mjs --add-post "Title" --summary "Summary" --version "v1.48.0"
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const dataPath = path.join(repoRoot, "src/_data/featureUpdates.json");
const tutorialModulePath = path.join(repoRoot, "engine/src/data/machinaTutorial.js");

function parseArg(flag) {
  const idx = process.argv.indexOf(flag);
  if (idx === -1 || idx + 1 >= process.argv.length) return null;
  return process.argv[idx + 1];
}

async function main() {
  const tutorialMod = await import(pathToFileURL(tutorialModulePath).href);
  const stops = Array.isArray(tutorialMod.TUTORIAL_STOPS) ? tutorialMod.TUTORIAL_STOPS : [];

  const current = fs.existsSync(dataPath)
    ? JSON.parse(fs.readFileSync(dataPath, "utf8"))
    : { lastUpdated: new Date().toISOString().slice(0, 10), inProgress: [], posts: [], toolGuides: [] };

  current.toolGuides = stops.map((stop, idx) => ({
    order: idx + 1,
    id: stop.id,
    title: stop.title,
    tagline: stop.tagline,
    route: `/machina${stop.route === "/" ? "/" : stop.route}`,
    tips: Array.isArray(stop.tips) ? stop.tips : [],
    rulebookPath: stop.rulebookPath || null,
    rulebookLabel: stop.rulebookLabel || null
  }));

  const addPostTitle = parseArg("--add-post");
  if (addPostTitle) {
    const summary = parseArg("--summary") || "New feature update shipped to production.";
    const version = parseArg("--version") || "Production";
    const today = new Date().toISOString().slice(0, 10);
    const slug = `${today}-${addPostTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
    current.posts = [
      {
        id: slug,
        date: today,
        version,
        category: "Shipped",
        title: addPostTitle,
        summary,
        highlights: [],
        links: []
      },
      ...(Array.isArray(current.posts) ? current.posts : [])
    ];
  }

  current.lastUpdated = new Date().toISOString().slice(0, 10);
  fs.writeFileSync(dataPath, `${JSON.stringify(current, null, 2)}\n`, "utf8");
  console.log(
    `Synced ${current.toolGuides.length} Caudex Machina tool guides into src/_data/featureUpdates.json` +
      (addPostTitle ? ` and added post "${addPostTitle}"` : "") +
      "."
  );
}

main().catch((err) => {
  console.error("Failed to sync feature updates:", err);
  process.exit(1);
});
