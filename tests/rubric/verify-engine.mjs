/**
 * @file    tests/rubric/verify-engine.mjs
 * @purpose Zero-dependency automated test runner verifying the 100-point
 *          deterministic rubric, fairness guardrails, Canadian English checks,
 *          and separate job-posting alignment module.
 * @version 1.0.0
 *
 * Run locally or in GitHub Actions with: node tests/rubric/verify-engine.mjs
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import BRAND_CONFIG from "../../core/config/brand.config.js";
import { normalizeResumeText } from "../../core/parsers/document-parser.js";
import scoreResume from "../../core/engine/score-resume.js";
import assessJobAlignment from "../../core/engine/alignment/job-alignment.js";
import { SAMPLE_RESUMES, SAMPLE_JOB_POSTING } from "../fixtures/sample-resumes.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "../..");

const rubricConfig = JSON.parse(
  fs.readFileSync(path.join(rootDir, "core/config/rubric.config.json"), "utf8")
);
const canadianDict = JSON.parse(
  fs.readFileSync(path.join(rootDir, "core/dictionaries/canadian-english.json"), "utf8")
);
const recruitingLexicon = JSON.parse(
  fs.readFileSync(path.join(rootDir, "core/dictionaries/recruiting-lexicon.json"), "utf8")
);

let passed = 0;

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    console.error(`  FAIL  ${name}`);
    console.error(`        ${err.message}`);
    process.exitCode = 1;
  }
}

console.log("Running JB Career Solutions Scorecard Verification Suite...\n");

test("Rubric categories and sub-checks sum strictly to 100 points", () => {
  const total = rubricConfig.categories.reduce((sum, cat) => {
    const sub = cat.checks.reduce((s, c) => s + c.maxPoints, 0);
    assert.equal(sub, cat.maxPoints, `Category ${cat.id} sub-checks must sum to ${cat.maxPoints}`);
    return sum + cat.maxPoints;
  }, 0);
  assert.equal(total, 100, "Total rubric points must equal 100");
});

test("Deterministic consistency: same résumé yields identical score twice", () => {
  const parsed = normalizeResumeText(SAMPLE_RESUMES.strongExperienced.text);
  const run1 = scoreResume({
    parsedDocument: parsed,
    careerStage: SAMPLE_RESUMES.strongExperienced.careerStage,
    rubricConfig,
    canadianDict,
    recruitingLexicon,
    brandConfig: BRAND_CONFIG,
  });
  const run2 = scoreResume({
    parsedDocument: parsed,
    careerStage: SAMPLE_RESUMES.strongExperienced.careerStage,
    rubricConfig,
    canadianDict,
    recruitingLexicon,
    brandConfig: BRAND_CONFIG,
  });
  assert.equal(run1.overallScore, run2.overallScore);
  assert.deepEqual(
    run1.categories.map((c) => c.score),
    run2.categories.map((c) => c.score)
  );
});

test("Strong Canadian experienced résumé scores in the Strong band (>= 85)", () => {
  const parsed = normalizeResumeText(SAMPLE_RESUMES.strongExperienced.text);
  const report = scoreResume({
    parsedDocument: parsed,
    careerStage: "experienced_professional",
    rubricConfig,
    canadianDict,
    recruitingLexicon,
    brandConfig: BRAND_CONFIG,
  });
  assert.ok(report.overallScore >= 85, `Expected >= 85, got ${report.overallScore}`);
  assert.equal(report.scoreBand.id, "strong");
});

test("Newcomer résumé flags Canadian privacy/spelling/objective items while recognizing WES/ECA", () => {
  const parsed = normalizeResumeText(SAMPLE_RESUMES.needsPolishNewcomer.text);
  const report = scoreResume({
    parsedDocument: parsed,
    careerStage: "newcomer_canada",
    rubricConfig,
    canadianDict,
    recruitingLexicon,
    brandConfig: BRAND_CONFIG,
  });
  assert.ok(report.overallScore < 80, `Expected < 80 for unpolished draft, got ${report.overallScore}`);
  const notesJoined = report.canadianStandardsNotes.join(" ").toLowerCase();
  assert.ok(notesJoined.includes("unnecessary personal details"), "Should flag DOB/marital status");
  assert.ok(notesJoined.includes("wes") || notesJoined.includes("eca"), "Should positively recognize WES/ECA");
  assert.ok(report.priorityImprovements.length === 3, "Should produce Top 3 priority improvements");
});

test("Recent graduate résumé is scored fairly with co-op and academic projects", () => {
  const parsed = normalizeResumeText(SAMPLE_RESUMES.recentGraduate.text);
  const report = scoreResume({
    parsedDocument: parsed,
    careerStage: "recent_graduate",
    rubricConfig,
    canadianDict,
    recruitingLexicon,
    brandConfig: BRAND_CONFIG,
  });
  assert.ok(report.overallScore >= 75, `Expected >= 75 for solid new grad, got ${report.overallScore}`);
  assert.equal(report.recommendations.cards.some((c) => c.id === "career-launch-kit"), true);
});

test("Job-posting alignment runs separately and matches key operations terms", () => {
  const alignment = assessJobAlignment(
    SAMPLE_RESUMES.strongExperienced.text,
    SAMPLE_JOB_POSTING,
    rubricConfig
  );
  assert.equal(alignment.hasEnoughData, true);
  assert.ok(alignment.scorePercent >= 70, `Expected >= 70% alignment, got ${alignment.scorePercent}%`);
  assert.ok(alignment.matched.length >= 5, "Should match multiple posting themes");
});

console.log(`\nCompleted: ${passed} tests passed.`);
