Gemini
AgentNew
New chat
Library
Images
Scheduled
Customize
Kyle Rogers
Pro
verify-engine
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

function loadRubric() {
  const candidates = [
    path.join(repoRoot, "core/config/rubric.config.json"),
    path.join(repoRoot, "rubric.config.json"),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      return JSON.parse(fs.readFileSync(p, "utf8"));
    }
  }
  throw new Error("Could not locate rubric.config.json");
}

function main() {
  const rubric = loadRubric();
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

  const requiredFiles = [
    "web/index.html",
    "web/scripts/app.js",
    "mobile-app/app-shell.html",
    "wordpress/jb-resume-scorecard/jb-resume-scorecard.php",
  ];
  for (const rel of requiredFiles) {
    const full = path.join(repoRoot, rel);
    assert(fs.existsSync(full), `Missing required suite file: ${rel}`);
  }

  console.log(`PASS: Rubric verified (100/100 across ${rubric.categories.length} categories) and core suite files present.`);
}

main();
