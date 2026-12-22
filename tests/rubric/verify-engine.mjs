/**
 * @file    tests/rubric/verify-engine.mjs
 * @purpose Deterministic verification suite for the JB Career Solutions
 *          100-point Canadian resume scoring rubric.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, "../..");

function assert(condition, message) {
  if (!condition) {
    throw new Error(`Verification failed: ${message}`);
  }
}

function findRubric(dir, depth = 0) {
  if (depth > 4 || !fs.existsSync(dir)) return null;
  const directCandidates = [
    path.join(dir, "core/config/rubric.config.json"),
    path.join(dir, "rubric.config.json"),
  ];
  for (const p of directCandidates) {
    if (fs.existsSync(p)) return p;
  }
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    if (entry.name === "node_modules" || entry.name === ".git") continue;
    const found = findRubric(path.join(dir, entry.name), depth + 1);
    if (found) return found;
  }
  return null;
}

function findSuiteRoot(startDir, depth = 0) {
  if (depth > 4 || !fs.existsSync(startDir)) return null;
  if (fs.existsSync(path.join(startDir, "web/index.html"))) {
    return startDir;
  }
  const entries = fs.readdirSync(startDir, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    if (entry.name === "node_modules" || entry.name === ".git") continue;
    const found = findSuiteRoot(path.join(startDir, entry.name), depth + 1);
    if (found) return found;
  }
  return null;
}

function main() {
  const rubricPath = findRubric(repoRoot);
  assert(rubricPath, `Could not locate rubric.config.json starting from ${repoRoot}`);

  const rubric = JSON.parse(fs.readFileSync(rubricPath, "utf8"));
  assert(Array.isArray(rubric.categories), "rubric.categories must be an array");

  let totalMax = 0;
  for (const cat of rubric.categories) {
    assert(typeof cat.maxPoints === "number" && cat.maxPoints > 0, `Invalid maxPoints for ${cat.id}`);
    if (Array.isArray(cat.checks) && cat.checks.length > 0) {
      const checkSum = cat.checks.reduce((acc, c) => acc + (Number(c.maxPoints) || 0), 0);
      assert(checkSum === cat.maxPoints, `Check sum ${checkSum} != ${cat.maxPoints} for ${cat.id}`);
    }
    totalMax += cat.maxPoints;
  }

  assert(totalMax === 100, `Expected total rubric points to equal 100, got ${totalMax}`);

  const suiteRoot = findSuiteRoot(repoRoot) || (
    path.basename(path.dirname(rubricPath)) === "config"
      ? path.resolve(path.dirname(rubricPath), "../..")
      : path.dirname(rubricPath)
  );

  const requiredFiles = [
    "web/index.html",
    "web/scripts/app.js",
    "mobile-app/app-shell.html",
    "wordpress/jb-resume-scorecard/jb-resume-scorecard.php",
  ];
  for (const rel of requiredFiles) {
    const full = path.join(suiteRoot, rel);
    assert(fs.existsSync(full), `Missing required suite file: ${rel}`);
  }

  console.log(`PASS: Rubric verified (100/100 across ${rubric.categories.length} categories) at ${path.relative(repoRoot, rubricPath)}.`);
}

main();