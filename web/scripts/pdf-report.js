/**
 * @file    web/scripts/pdf-report.js
 * @purpose Generates a branded Black, Gold & Cream downloadable PDF report
 *          100% inside the user's browser (zero server upload, zero cost).
 * @version 1.3.0 (Offline Retry Recovery Fix)
 */

const JSPDF_ESM_URL = "https://cdn.jsdelivr.net/npm/jspdf@2.5.2/+esm";
let jspdfPromise = null;

async function loadJsPdf() {
  if (!jspdfPromise) {
    jspdfPromise = import(JSPDF_ESM_URL)
      .then((mod) => mod.jsPDF || mod.default?.jsPDF || mod.default)
      .catch((err) => {
        jspdfPromise = null; // Allow clean retry once back online
        throw err;
      });
  }
  return jspdfPromise;
}

/**
 * Generates and downloads a branded JB Career Solutions Scorecard PDF.
 * Falls back gracefully to window.print() if offline or CDN-blocked.
 */

async function loadBrandLogoDataUrl() {
  const candidates = [
    new URL("../assets/brand/logos/jb-logo.jpg", import.meta.url).href,
    new URL("../../assets/brand/logos/jb-logo.jpg", import.meta.url).href,
  ];
  for (const url of candidates) {
    try {
      const res = await fetch(url);
      if (!res.ok) continue;
      const blob = await res.blob();
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
      if (typeof dataUrl === "string" && dataUrl.startsWith("data:image/")) {
        return dataUrl;
      }
    } catch {
      // Try next path silently
    }
  }
  return null;
}

export async function downloadBrandedPdfReport(report, alignmentResult, brandConfig) {
  try {
    const JsPDF = await loadJsPdf();
    const doc = new JsPDF({ unit: "pt", format: "letter", orientation: "portrait" });

    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const margin = 44;
    const contentW = pageW - margin * 2;
    let y = 0;

    // Exact Live JB Career Solutions Palette RGB (#171717, #C7A24A, #735A2D, #F9F9F7, #22211F)
    const obsidian = [23, 23, 23];
    const gold = [199, 162, 74];
    const goldDeep = [115, 90, 45];
    const cream = [249, 249, 247];
    const ink = [34, 33, 31];
    const muted = [110, 106, 97];

    const ensureSpace = (needed = 60) => {
      if (y + needed > pageH - 54) {
        doc.addPage();
        y = 48;
      }
    };

    const drawFooter = (pageNumber, totalPages) => {
      doc.setDrawColor(...gold);
      doc.setLineWidth(0.75);
      doc.line(margin, pageH - 38, pageW - margin, pageH - 38);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(...muted);
      doc.text(
        `${brandConfig.brand.companyName}  •  ${brandConfig.contact.websiteUrl.replace("https://", "")}  •  ${brandConfig.contact.phoneDisplay}`,
        margin,
        pageH - 22
      );
      doc.text(`Page ${pageNumber} of ${totalPages}`, pageW - margin, pageH - 22, { align: "right" });
    };

    // --- Executive Black & Gold Header Banner ---
    const logoDataUrl = await loadBrandLogoDataUrl();
    const textX = logoDataUrl ? margin + 74 : margin;

    doc.setFillColor(...obsidian);
    doc.rect(0, 0, pageW, 108, "F");
    doc.setFillColor(...gold);
    doc.rect(0, 108, pageW, 4, "F");

    if (logoDataUrl) {
      doc.setFillColor(252, 249, 243);
      doc.setDrawColor(...gold);
      doc.setLineWidth(1.1);
      doc.roundedRect(margin, 22, 60, 60, 8, 8, "FD");
      doc.addImage(logoDataUrl, "JPEG", margin + 3, 25, 54, 54);
    }

    doc.setFont("times", "bold");
    doc.setFontSize(20);
    doc.setTextColor(247, 243, 234);
    doc.text("JB Career Solutions", textX, 42);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(...gold);
    doc.text("STRATEGY BEFORE DOCUMENTS  •  FREE CANADIAN RÉSUMÉ SCORECARD", textX, 58);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(215, 206, 192);
    const dateStr = new Date().toLocaleDateString("en-CA", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    doc.text(`Career Stage: ${report.careerStageLabel}  |  Generated: ${dateStr}`, textX, 82);

    // Score Badge in Header
    doc.setFillColor(28, 28, 32);
    doc.setDrawColor(...gold);
    doc.setLineWidth(1.2);
    doc.roundedRect(pageW - margin - 104, 22, 104, 68, 8, 8, "FD");
    doc.setFont("times", "bold");
    doc.setFontSize(28);
    doc.setTextColor(...gold);
    doc.text(`${report.overallScore}`, pageW - margin - 52, 56, { align: "center" });
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(247, 243, 234);
    doc.text("OUT OF 100", pageW - margin - 52, 74, { align: "center" });

    y = 132;

    // --- Score Band & Guidance Disclaimer ---
    doc.setFillColor(...cream);
    doc.setDrawColor(...gold);
    doc.setLineWidth(0.75);
    const summaryLines = doc.splitTextToSize(report.scoreBand.summary || "", contentW - 24);
    const boxH = 44 + summaryLines.length * 13;
    doc.roundedRect(margin, y, contentW, boxH, 6, 6, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...goldDeep);
    doc.text(report.scoreBand.label.toUpperCase(), margin + 12, y + 20);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(...ink);
    doc.text(summaryLines, margin + 12, y + 36);
    y += boxH + 16;

    // --- Category Breakdown ---
    doc.setFont("times", "bold");
    doc.setFontSize(14);
    doc.setTextColor(...ink);
    doc.text("Category Score Breakdown", margin, y);
    y += 16;

    for (const cat of report.categories) {
      ensureSpace(78);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.5);
      doc.setTextColor(...ink);
      doc.text(cat.label, margin, y);
      doc.setTextColor(...goldDeep);
      doc.text(`${cat.score} / ${cat.maxPoints} pts`, pageW - margin, y, { align: "right" });

      y += 6;
      doc.setFillColor(235, 228, 214);
      doc.roundedRect(margin, y, contentW, 7, 3, 3, "F");
      doc.setFillColor(...gold);
      doc.roundedRect(margin, y, Math.max(6, (contentW * cat.percent) / 100), 7, 3, 3, "F");
      y += 16;

      for (const ch of cat.checks) {
        ensureSpace(28);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8.8);
        doc.setTextColor(...ink);
        doc.text(`• ${ch.label} (${ch.score}/${ch.maxPoints})`, margin + 6, y);
        y += 11;
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.5);
        doc.setTextColor(...muted);
        const rLines = doc.splitTextToSize(ch.reason, contentW - 18);
        doc.text(rLines, margin + 14, y);
        y += rLines.length * 10.5 + 4;
      }
      y += 6;
    }

    // --- Strengths ---
    ensureSpace(80);
    doc.setFont("times", "bold");
    doc.setFontSize(14);
    doc.setTextColor(...ink);
    doc.text("What You Are Doing Well", margin, y);
    y += 15;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.2);
    doc.setTextColor(...ink);
    for (const s of report.strengths) {
      ensureSpace(22);
      const sLines = doc.splitTextToSize(`✓  ${s}`, contentW - 8);
      doc.text(sLines, margin + 4, y);
      y += sLines.length * 12 + 4;
    }
    y += 10;

    // --- Separate Job Alignment (if present) ---
    if (alignmentResult && alignmentResult.hasEnoughData) {
      ensureSpace(100);
      doc.setFont("times", "bold");
      doc.setFontSize(14);
      doc.setTextColor(...ink);
      doc.text(`Job-Posting Alignment (Separate): ${alignmentResult.scorePercent}%`, margin, y);
      y += 14;

      const writeBucket = (label, items) => {
        ensureSpace(30);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9);
        doc.setTextColor(...goldDeep);
        doc.text(label, margin, y);
        y += 11;
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.8);
        doc.setTextColor(...ink);
        const txt = items.length ? items.join(", ") : "None flagged.";
        const lines = doc.splitTextToSize(txt, contentW);
        doc.text(lines, margin, y);
        y += lines.length * 11 + 6;
      };

      writeBucket("Reflected in Your Résumé:", alignmentResult.matched);
      writeBucket("Partially Reflected:", alignmentResult.partial);
      writeBucket("Not Yet Mentioned in Document:", alignmentResult.notMentioned);
      y += 6;
    }

    // --- Top 3 Priority Improvements ---
    ensureSpace(90);
    doc.setFont("times", "bold");
    doc.setFontSize(14);
    doc.setTextColor(...ink);
    doc.text("Top Priority Improvements & Rewrite Patterns", margin, y);
    y += 16;

    for (const p of report.priorityImprovements) {
      ensureSpace(88);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(...goldDeep);
      doc.text(`Priority #${p.rank}: ${p.title} (${p.categoryLabel})`, margin, y);
      y += 12;

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.8);
      doc.setTextColor(...ink);
      const aLines = doc.splitTextToSize(p.action, contentW);
      doc.text(aLines, margin, y);
      y += aLines.length * 11 + 4;

      const bLines = doc.splitTextToSize(`Before: ${p.before}`, contentW - 12);
      doc.setTextColor(...muted);
      doc.text(bLines, margin + 8, y);
      y += bLines.length * 10.5 + 3;

      const afLines = doc.splitTextToSize(`Stronger Pattern: ${p.after}`, contentW - 12);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(...ink);
      doc.text(afLines, margin + 8, y);
      y += afLines.length * 10.5 + 10;
    }

    // --- Guidance Disclaimer & Next Step CTA ---
    ensureSpace(95);
    doc.setFillColor(...obsidian);
    doc.roundedRect(margin, y, contentW, 64, 6, 6, "F");
    doc.setFont("times", "bold");
    doc.setFontSize(12);
    doc.setTextColor(...gold);
    doc.text("Ready for Personalized Recruiter Support?", margin + 14, y + 22);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(247, 243, 234);
    doc.text(
      `Book a Free 30-Minute Discovery Call: ${brandConfig.contact.discoveryCallUrl}`,
      margin + 14,
      y + 38
    );
    doc.text(
      `Direct: ${brandConfig.contact.phoneDisplay}  |  ${brandConfig.contact.email}`,
      margin + 14,
      y + 52
    );
    y += 76;

    ensureSpace(34);
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8);
    doc.setTextColor(...muted);
    const dLines = doc.splitTextToSize(`Note: ${report.disclaimer}`, contentW);
    doc.text(dLines, margin, y);

    const totalPages = doc.getNumberOfPages();
    for (let i = 1; i <= totalPages; i += 1) {
      doc.setPage(i);
      drawFooter(i, totalPages);
    }

    doc.save("JB-Career-Solutions-Resume-Scorecard.pdf");
    return { ok: true, method: "jspdf" };
  } catch (err) {
    // Graceful print-to-PDF fallback if CDN is blocked or offline
    window.print();
    return { ok: true, method: "print_fallback", detail: String(err) };
  }
}

export default downloadBrandedPdfReport;
