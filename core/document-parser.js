/**
 * @file    core/parsers/document-parser.js
 * @purpose 100% browser-side PDF, DOCX, and plain-text rÃ©sumÃ© parser for
 *          JB Career Solutions. Zero files are uploaded to any server.
 * @version 1.0.0
 *
 * Dependencies are loaded lazily from pinned CDN ESM modules only when a user
 * actually selects a PDF or DOCX file, keeping initial page load lightweight.
 */

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB safety limit
const MIN_EXTRACTABLE_CHARS = 120;
const MIN_CHARS_PER_PAGE_FOR_TEXT_PDF = 85;

// Pinned browser-compatible ESM CDN endpoints (zero API keys, zero subscriptions)
const PDFJS_ESM_URL = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.8.69/build/pdf.min.mjs";
const PDFJS_WORKER_URL = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.8.69/build/pdf.worker.min.mjs";
const MAMMOTH_ESM_URL = "https://cdn.jsdelivr.net/npm/mammoth@1.8.0/+esm";

let pdfjsPromise = null;
let mammothPromise = null;

async function loadPdfJs() {
  if (!pdfjsPromise) {
    pdfjsPromise = import(PDFJS_ESM_URL).then((mod) => {
      if (mod.GlobalWorkerOptions) {
        mod.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL;
      }
      return mod;
    });
  }
  return pdfjsPromise;
}

async function loadMammoth() {
  if (!mammothPromise) {
    mammothPromise = import(MAMMOTH_ESM_URL).then((mod) => mod.default || mod);
  }
  return mammothPromise;
}

/**
 * Normalizes raw extracted text into a clean, consistent structure
 * consumed by the deterministic 100-point scoring engine.
 */
export function normalizeResumeText(rawText, meta = {}) {
  const cleaned = String(rawText || "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  const lines = cleaned
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const bulletLines = lines.filter((line) => /^([â€¢â—â–ªâ—¦â€£â€“â€”\-*]|\d+[.)])\s+/.test(line));
  const words = cleaned ? cleaned.split(/\s+/).filter(Boolean) : [];
  const wordCount = words.length;
  const charCount = cleaned.length;

  // Estimate page count when not directly provided by PDF parser
  const estimatedPages =
    typeof meta.pageCount === "number" && meta.pageCount > 0
      ? meta.pageCount
      : Math.max(1, Math.round(wordCount / 460));

  // Detect corrupted / garbled glyph ratios (common in broken PDF encodings)
  const nonAsciiSymbols = (cleaned.match(/[\uFFFD\u0000-\u0008\u000E-\u001F]/g) || []).length;
  const garbledRatio = charCount > 0 ? nonAsciiSymbols / charCount : 0;

  const isUnreadableOrScanned =
    charCount < MIN_EXTRACTABLE_CHARS ||
    wordCount < 25 ||
    garbledRatio > 0.04 ||
    Boolean(meta.suspectedScannedPdf);

  return {
    ok: !isUnreadableOrScanned,
    isUnreadableOrScanned,
    sourceType: meta.sourceType || "text",
    fileExtension: meta.fileExtension || "txt",
    rawText: cleaned,
    lines,
    bulletLines,
    wordCount,
    charCount,
    pageCount: estimatedPages,
    layoutSignals: {
      hasTables: Boolean(meta.hasTables),
      hasMultiColumnLayout: Boolean(meta.hasMultiColumnLayout),
      hasEmbeddedImages: Boolean(meta.hasEmbeddedImages),
      garbledRatio: Number(garbledRatio.toFixed(4)),
    },
    warningMessage: isUnreadableOrScanned
      ? "We could not extract enough readable text from this file. It may be a scanned image PDF or use a non-standard font encoding. Many Applicant Tracking Systems (ATS) will also struggle to read it. Try exporting a text-based PDF/Word (.docx) file or pasting your rÃ©sumÃ© text below."
      : null,
  };
}

/**
 * Parses a PDF file entirely in browser memory using pdf.js.
 * Inspects X-coordinate clustering to detect multi-column layouts that can
 * confuse older Applicant Tracking Systems.
 */
async function parsePdfFile(file) {
  const pdfjs = await loadPdfJs();
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;

  const pageTexts = [];
  let multiColumnPageHits = 0;

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
    const page = await pdf.getPage(pageNum);
    const viewport = page.getViewport({ scale: 1 });
    const textContent = await page.getTextContent();

    const items = (textContent.items || []).filter(
      (item) => typeof item.str === "string" && item.str.trim().length > 0
    );

    // Heuristic: group items by approximate Y row to reconstruct lines and check columns
    const rows = new Map();
    for (const item of items) {
      const tx = item.transform || [1, 0, 0, 1, 0, 0];
      const x = Math.round(tx[4]);
      const y = Math.round(tx[5] / 4) * 4;
      if (!rows.has(y)) rows.set(y, []);
      rows.get(y).push({ x, str: item.str });
    }

    const sortedYs = Array.from(rows.keys()).sort((a, b) => b - a);
    let wideSplitRows = 0;
    const reconstructedLines = [];

    for (const y of sortedYs) {
      const rowItems = rows.get(y).sort((a, b) => a.x - b.x);
      if (rowItems.length >= 2) {
        const minX = rowItems[0].x;
        const maxX = rowItems[rowItems.length - 1].x;
        const hasLeftAnchor = minX < viewport.width * 0.25;
        const hasMidRightColumn = rowItems.some(
          (part) => part.x > viewport.width * 0.42 && part.x < viewport.width * 0.72
        );
        if (hasLeftAnchor && hasMidRightColumn && maxX - minX > viewport.width * 0.35) {
          wideSplitRows += 1;
        }
      }
      reconstructedLines.push(rowItems.map((r) => r.str).join(" ").trim());
    }

    if (wideSplitRows >= 8) {
      multiColumnPageHits += 1;
    }

    pageTexts.push(reconstructedLines.join("\n"));
  }

  const combinedText = pageTexts.join("\n\n");
  const charsPerPage = pdf.numPages > 0 ? combinedText.trim().length / pdf.numPages : 0;
  const suspectedScannedPdf = charsPerPage < MIN_CHARS_PER_PAGE_FOR_TEXT_PDF;

  return normalizeResumeText(combinedText, {
    sourceType: "pdf",
    fileExtension: "pdf",
    pageCount: pdf.numPages,
    hasMultiColumnLayout: multiColumnPageHits > 0,
    hasTables: false,
    suspectedScannedPdf,
  });
}

/**
 * Parses a Word (.docx) file entirely in browser memory using mammoth.js.
 * Checks generated HTML for <table> and <img> elements as ATS layout signals.
 */
async function parseDocxFile(file) {
  const mammoth = await loadMammoth();
  const arrayBuffer = await file.arrayBuffer();

  const [rawResult, htmlResult] = await Promise.all([
    mammoth.extractRawText({ arrayBuffer }),
    mammoth.convertToHtml({ arrayBuffer }),
  ]);

  const html = htmlResult.value || "";
  const hasTables = /<table\b/i.test(html);
  const hasEmbeddedImages = /<img\b/i.test(html);

  return normalizeResumeText(rawResult.value || "", {
    sourceType: "docx",
    fileExtension: "docx",
    hasTables,
    hasEmbeddedImages,
    hasMultiColumnLayout: false,
  });
}

/**
 * Main entry point called by web/scripts/app.js.
 * Accepts either a File object (PDF/DOCX) or pasted plain text.
 */
export async function parseResumeInput({ file = null, pastedText = "" } = {}) {
  if (file) {
    if (file.size > MAX_FILE_BYTES) {
      return {
        ok: false,
        isUnreadableOrScanned: false,
        sourceType: "file",
        fileExtension: "unknown",
        warningMessage:
          "This file is larger than 5 MB. Please upload a standard PDF or Word (.docx) rÃ©sumÃ© under 5 MB, or paste your rÃ©sumÃ© text below.",
      };
    }

    const nameLower = (file.name || "").toLowerCase();
    const isPdf = file.type === "application/pdf" || nameLower.endsWith(".pdf");
    const isDocx =
      file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
      nameLower.endsWith(".docx");

    if (!isPdf && !isDocx) {
      return {
        ok: false,
        isUnreadableOrScanned: false,
        sourceType: "file",
        fileExtension: "unsupported",
        warningMessage:
          "Please upload a PDF (.pdf) or Word (.docx) file. Legacy .doc or image files can be saved as .docx or pasted into the text box below.",
      };
    }

    try {
      return isPdf ? await parsePdfFile(file) : await parseDocxFile(file);
    } catch (err) {
      return {
        ok: false,
        isUnreadableOrScanned: true,
        sourceType: isPdf ? "pdf" : "docx",
        fileExtension: isPdf ? "pdf" : "docx",
        warningMessage:
          "We could not read this document cleanly in your browser (it may be password-protected, corrupted, or image-only). Please try a standard unprotected PDF/DOCX or paste your rÃ©sumÃ© text below.",
        errorDetail: err instanceof Error ? err.message : String(err),
      };
    }
  }

  if (pastedText && pastedText.trim().length > 0) {
    return normalizeResumeText(pastedText, {
      sourceType: "pasted_text",
      fileExtension: "txt",
    });
  }

  return {
    ok: false,
    isUnreadableOrScanned: false,
    sourceType: "none",
    fileExtension: "none",
    warningMessage:
      "Please upload a PDF or Word (.docx) rÃ©sumÃ©, or open the text box below to paste your rÃ©sumÃ© text.",
  };
}

export default parseResumeInput;
