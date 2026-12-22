/**
 * @file    core/engine/alignment/job-alignment.js
 * @purpose Separate, transparent Job-Posting Alignment module for JB Career
 *          Solutions. Never alters the 100-point résumé quality score and
 *          never assumes a candidate lacks an unlisted skill.
 * @version 1.0.0
 */

const STOP_WORDS = new Set([
  "a", "about", "above", "across", "after", "again", "against", "all", "also",
  "am", "an", "and", "any", "are", "as", "at", "be", "because", "been", "before",
  "being", "below", "between", "both", "but", "by", "can", "canada", "canadian",
  "candidate", "candidates", "company", "could", "day", "days", "do", "does",
  "doing", "down", "during", "each", "either", "employer", "employment", "equal",
  "etc", "every", "few", "for", "from", "full", "further", "good", "great", "had",
  "has", "have", "having", "he", "her", "here", "hers", "herself", "him",
  "himself", "his", "how", "ideal", "if", "in", "include", "including", "into",
  "is", "it", "its", "itself", "job", "join", "just", "looking", "make", "may",
  "me", "more", "most", "must", "my", "myself", "new", "no", "nor", "not", "now",
  "of", "off", "on", "once", "one", "only", "opportunity", "or", "other", "our",
  "ours", "out", "over", "own", "part", "per", "please", "position", "preferred",
  "qualifications", "required", "requirements", "responsibilities", "role",
  "same", "seeking", "she", "should", "skills", "so", "some", "strong", "such",
  "team", "than", "that", "the", "their", "theirs", "them", "themselves", "then",
  "there", "these", "they", "this", "those", "through", "time", "to", "too",
  "under", "until", "up", "us", "very", "was", "we", "well", "were", "what",
  "when", "where", "which", "while", "who", "whom", "why", "will", "with",
  "within", "work", "working", "would", "year", "years", "you", "your", "yours",
  "ability", "experience", "experienced", "knowledge", "proven", "excellent",
  "demonstrated", "minimum", "plus", "bonus", "asset", "assets", "apply",
  "salary", "benefits", "hybrid", "remote", "onsite", "permanent", "contract"
]);

const CURATED_MULTIWORD_THEMES = [
  "project management", "change management", "stakeholder management",
  "account management", "client relations", "customer service",
  "business development", "strategic planning", "financial analysis",
  "budget management", "risk management", "supply chain", "process improvement",
  "quality assurance", "data analysis", "business intelligence",
  "human resources", "talent acquisition", "employee relations",
  "performance management", "occupational health", "health and safety",
  "regulatory compliance", "contract negotiation", "vendor management",
  "cross-functional", "microsoft office", "microsoft excel", "power bi",
  "salesforce", "sap", "sql", "python", "javascript", "agile", "scrum",
  "lean six sigma", "public speaking", "bilingual", "french", "crm", "erp",
  "p&l", "kpi", "sop", "onboarding", "mentorship", "conflict resolution",
  "report writing", "grant writing", "digital marketing", "social media",
  "search engine optimization", "seo", "content strategy", "cloud computing",
  "cybersecurity", "network security", "it support", "help desk",
  "product management", "user experience", "inventory management",
  "logistics", "procurement", "bookkeeping", "accounts payable",
  "accounts receivable", "payroll", "tax compliance", "clinical care",
  "patient care", "case management", "community outreach", "policy analysis",
  "executive leadership", "board governance", "operations management",
  "continuous improvement", "root cause analysis", "time management"
];

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeText(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[^a-z0-9+#&/.\-\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stemWord(word) {
  let w = word.toLowerCase();
  if (w.length <= 4) return w;
  if (w.endsWith("ies") && w.length > 5) return `${w.slice(0, -3)}y`;
  if (w.endsWith("ing") && w.length > 6) return w.slice(0, -3);
  if (w.endsWith("ed") && w.length > 5) return w.slice(0, -2);
  if (w.endsWith("es") && w.length > 5) return w.slice(0, -2);
  if (w.endsWith("s") && !w.endsWith("ss") && w.length > 4) return w.slice(0, -1);
  return w;
}

function formatDisplayTerm(term) {
  const upperAcronyms = new Set([
    "sql", "sap", "crm", "erp", "p&l", "kpi", "sop", "seo", "hr", "it",
    "cpa", "pmp", "cfa", "mba", "aws", "gcp", "api", "b2b", "b2c", "bi",
    "chrp", "chrl", "csm", "itil", "wes", "eca"
  ]);
  return term
    .split(" ")
    .map((part) => {
      if (upperAcronyms.has(part.toLowerCase())) return part.toUpperCase();
      if (part.toLowerCase() === "power") return "Power";
      return part.charAt(0).toUpperCase() + part.slice(1);
    })
    .join(" ");
}

function extractPostingTerms(jobPostingText) {
  const normalized = normalizeText(jobPostingText);
  if (!normalized || normalized.length < 30) return [];

  const selected = new Map();

  // 1. Curated domain phrases & multi-word skills
  for (const phrase of CURATED_MULTIWORD_THEMES) {
    const rx = new RegExp(`(?:^|\\s)${escapeRegex(phrase)}(?:$|\\s)`, "i");
    if (rx.test(normalized)) {
      selected.set(phrase, { term: phrase, weight: 3 });
    }
  }

  // 2. Meaningful capitalized/acronym tokens and frequent domain words
  const tokens = normalized.split(" ").filter(Boolean);
  const freq = new Map();

  for (const rawToken of tokens) {
    const clean = rawToken.replace(/^[.,/\\-]+|[.,/\\-]+$/g, "");
    if (!clean || clean.length < 2) continue;
    if (/^\d+$/.test(clean)) continue;
    if (STOP_WORDS.has(clean)) continue;
    if (clean.length === 2 && !["bi", "hr", "it", "qa", "ui", "ux", "ai"].includes(clean)) {
      continue;
    }
    freq.set(clean, (freq.get(clean) || 0) + 1);
  }

  // Rank remaining single-word terms by frequency and length
  const rankedSingle = Array.from(freq.entries())
    .filter(([word]) => {
      // Skip if already represented inside an extracted multi-word phrase
      for (const existing of selected.keys()) {
        if (existing.includes(" ") && existing.split(" ").includes(word)) {
          return false;
        }
      }
      return true;
    })
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length);

  for (const [word, count] of rankedSingle) {
    if (selected.size >= 24) break;
    if (count >= 2 || word.length >= 6 || ["sql", "sap", "crm", "erp", "aws", "seo", "kpi", "pmp", "cpa"].includes(word)) {
      selected.set(word, { term: word, weight: count >= 2 ? 2 : 1 });
    }
  }

  return Array.from(selected.values()).slice(0, 24);
}

/**
 * Evaluates alignment between a parsed résumé and an optional job posting.
 * Strictly separate from the 100-point résumé quality score.
 */
export function assessJobAlignment(resumeText, jobPostingText, rubricConfig = {}) {
  const trimmedPosting = String(jobPostingText || "").trim();
  if (!trimmedPosting) {
    return null;
  }

  const terms = extractPostingTerms(trimmedPosting);
  const neutralNote =
    rubricConfig?.jobAlignment?.neutralNote ||
    "Terms listed under 'Not Yet Mentioned' simply did not appear in the uploaded document text—this does not assume you lack the skill or qualification.";

  if (terms.length === 0) {
    return {
      hasEnoughData: false,
      scorePercent: null,
      matched: [],
      partial: [],
      notMentioned: [],
      neutralNote:
        "Please paste a fuller job description (including key responsibilities and qualifications) to run a meaningful job-alignment check.",
    };
  }

  const normalizedResume = normalizeText(resumeText);
  const resumeWords = normalizedResume.split(" ").filter(Boolean);
  const resumeStems = new Set(resumeWords.map(stemWord));

  const matched = [];
  const partial = [];
  const notMentioned = [];

  let earnedWeight = 0;
  let totalWeight = 0;

  for (const item of terms) {
    const { term, weight } = item;
    totalWeight += weight;

    const exactRx = new RegExp(`(?:^|\\s)${escapeRegex(term)}(?:$|\\s)`, "i");
    if (exactRx.test(normalizedResume)) {
      matched.push(formatDisplayTerm(term));
      earnedWeight += weight;
      continue;
    }

    if (term.includes(" ")) {
      const parts = term.split(" ").filter((p) => p.length > 2 && !STOP_WORDS.has(p));
      const matchedParts = parts.filter((p) => resumeStems.has(stemWord(p)));
      if (parts.length > 0 && matchedParts.length === parts.length) {
        matched.push(formatDisplayTerm(term));
        earnedWeight += weight * 0.9;
      } else if (matchedParts.length >= 1) {
        partial.push(formatDisplayTerm(term));
        earnedWeight += weight * 0.45;
      } else {
        notMentioned.push(formatDisplayTerm(term));
      }
    } else if (resumeStems.has(stemWord(term))) {
      partial.push(formatDisplayTerm(term));
      earnedWeight += weight * 0.7;
    } else {
      notMentioned.push(formatDisplayTerm(term));
    }
  }

  const scorePercent =
    totalWeight > 0 ? Math.min(100, Math.round((earnedWeight / totalWeight) * 100)) : 0;

  return {
    hasEnoughData: true,
    scorePercent,
    totalTermsEvaluated: terms.length,
    matched: matched.slice(0, 14),
    partial: partial.slice(0, 10),
    notMentioned: notMentioned.slice(0, 14),
    neutralNote,
  };
}

export default assessJobAlignment;
