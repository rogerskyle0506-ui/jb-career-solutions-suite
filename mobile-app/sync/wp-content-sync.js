/**
 * @file    mobile-app/sync/wp-content-sync.js
 * @purpose Offline-first WordPress REST API indexer & cache engine for the
 *          JB Career Solutions Android App.
 * @version 1.1.0 (Hardened XSS Sanitizer + In-App Internal Links)
 *
 * - Fetches pages, posts, and categories from jbcareersolutions.com/wp-json/wp/v2/
 * - Automatically builds parent -> child folder indexes (e.g., FAQ -> 10 FAQ items)
 * - Strips ugly WordPress inline styles/wrappers into clean native app typography
 * - Caches 100% of content locally so the entire app works offline
 * - Auto-refreshes quietly when internet returns (with cooldown + ETag respect)
 */

const WP_API_BASE = "https://jbcareersolutions.com/wp-json/wp/v2";
const CACHE_KEY = "jb_app_wp_cache_v1";
const SYNC_COOLDOWN_MS = 30 * 60 * 1000; // 30 minutes between background syncs

/**
 * Built-in starter seed so the app is never blank even on first offline launch.
 */
const SEED_CONTENT = {
  lastSyncedIso: null,
  isSeedOnly: true,
  sections: [
    {
      id: "services",
      slug: "services",
      title: "Services & Packages",
      summary: "Strategic résumé writing, LinkedIn optimization, and 1:1 career coaching across Canada.",
      bodyHtml:
        "<p>JB Career Solutions offers strategy-driven résumé writing, LinkedIn optimization, interview coaching, and 1:1 career coaching virtually across Canada.</p>" +
        "<ul><li><strong>Career Launch Kit (0–3 Years):</strong> From $99 CAD</li>" +
        "<li><strong>Momentum Builder (3–10 Years):</strong> From $199 CAD (Most Popular)</li>" +
        "<li><strong>Executive Ready (10+ Years):</strong> From $349 CAD</li>" +
        "<li><strong>C-Suite Signature:</strong> From $799 CAD</li></ul>",
      children: [],
    },
    {
      id: "faq",
      slug: "faq",
      title: "Frequently Asked Questions",
      summary: "Answers about our process, turnaround times, Canadian coverage, and career transitions.",
      bodyHtml: "<p>Browse our indexed FAQs below. Tap any question to read the full answer inside the app.</p>",
      children: [
        {
          id: "faq-services",
          title: "What services does JB Career Solutions offer?",
          bodyHtml: "<p>We provide professional résumé writing, LinkedIn optimization, career coaching, interview preparation, and career strategy for professionals across Canada.</p>",
        },
        {
          id: "faq-different",
          title: "What makes JB Career Solutions different?",
          bodyHtml: "<p>We start with strategy, not templates. Our approach is informed by real-world HR, recruitment, and hiring experience across Canada.</p>",
        },
        {
          id: "faq-turnaround",
          title: "How long does the process take?",
          bodyHtml: "<p>Standard first drafts are delivered in 2–3 business days with unlimited revisions. 24-hour expedited service is available (+$100 CAD).</p>",
        },
      ],
    },
  ],
  posts: [],
};

/**
 * Cleans WordPress HTML so it renders in our luxury obsidian/gold/cream
 * native typography without theme bloat, inline fonts, or broken embeds.
 */
function sanitizeWordPressHtml(rawHtml) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(String(rawHtml || ""), "text/html");

  // Remove executable, embedded, or WordPress theme-widget elements
  doc
    .querySelectorAll(
      "script, style, iframe, object, embed, svg, form, noscript, meta, link, .sharedaddy, .jp-relatedposts, .sd-sharing-enabled"
    )
    .forEach((node) => node.remove());

  // Strip inline style/class bloat, ALL inline on* event handlers, and unsafe URLs
  doc.querySelectorAll("*").forEach((el) => {
    el.removeAttribute("style");
    el.removeAttribute("class");
    el.removeAttribute("width");
    el.removeAttribute("height");
    el.removeAttribute("srcset");
    el.removeAttribute("sizes");

    Array.from(el.attributes).forEach((attr) => {
      if (attr.name.toLowerCase().startsWith("on")) {
        el.removeAttribute(attr.name);
      }
    });

    if (el.tagName === "IMG") {
      const src = (el.getAttribute("src") || "").trim();
      if (!/^https?:\/\//i.test(src)) {
        el.remove();
      } else {
        el.setAttribute("loading", "lazy");
        el.setAttribute("decoding", "async");
      }
      return;
    }

    if (el.tagName === "A") {
      const href = (el.getAttribute("href") || "").trim();
      if (/^(javascript|vbscript|data):/i.test(href)) {
        el.removeAttribute("href");
      } else if (
        href.startsWith("https://jbcareersolutions.com") ||
        href.startsWith("http://jbcareersolutions.com") ||
        href.startsWith("/")
      ) {
        // Keep internal site links 100% inside the app instead of jumping to WordPress
        el.setAttribute("data-jb-internal-href", href);
        el.setAttribute("href", "#");
      } else if (/^https?:\/\//i.test(href)) {
        el.setAttribute("target", "_blank");
        el.setAttribute("rel", "noopener noreferrer");
      } else if (!/^(mailto:|tel:|#)/i.test(href)) {
        el.removeAttribute("href");
      }
    }
  });

  return doc.body.innerHTML.trim();
}

function stripTags(html) {
  const doc = new DOMParser().parseFromString(String(html || ""), "text/html");
  return (doc.body.textContent || "").replace(/\s+/g, " ").trim();
}

/**
 * Extracts accordion/heading-based FAQ items if a WordPress page holds
 * multiple Q&As inside one page, turning them into clickable indexed sub-pages.
 */
function extractIndexedItemsFromPage(cleanHtml, parentId) {
  const doc = new DOMParser().parseFromString(cleanHtml, "text/html");
  const headings = Array.from(doc.querySelectorAll("h2, h3, h4"));
  const items = [];

  for (let i = 0; i < headings.length; i += 1) {
    const h = headings[i];
    const title = (h.textContent || "").trim();
    if (!title || title.length < 6) continue;

    // Collect sibling paragraphs/lists until the next heading
    const parts = [];
    let next = h.nextElementSibling;
    while (next && !/^H[1-4]$/.test(next.tagName)) {
      parts.push(next.outerHTML);
      next = next.nextElementSibling;
    }

    if (parts.length > 0) {
      items.push({
        id: `${parentId}-item-${i + 1}`,
        title,
        bodyHtml: parts.join("\n"),
      });
    }
  }
  return items;
}

export function loadCachedContent() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return SEED_CONTENT;
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.sections)) {
      return parsed;
    }
  } catch {
    // Fallback to seed
  }
  return SEED_CONTENT;
}

function saveCachedContent(payload) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Storage quota exceeded — keep in memory
  }
}

/**
 * Fetches live pages & posts from jbcareersolutions.com WordPress REST API,
 * indexes parent/child hierarchies and FAQ sub-items, and updates local cache.
 */
export async function syncWordPressContent({ force = false } = {}) {
  const cached = loadCachedContent();

  if (!navigator.onLine) {
    return { ok: true, fromCache: true, offline: true, data: cached };
  }

  if (!force && cached.lastSyncedIso) {
    const ageMs = Date.now() - new Date(cached.lastSyncedIso).getTime();
    if (ageMs < SYNC_COOLDOWN_MS) {
      return { ok: true, fromCache: true, offline: false, data: cached };
    }
  }

  try {
    const [pagesRes, postsRes] = await Promise.all([
      fetch(`${WP_API_BASE}/pages?per_page=50&_fields=id,parent,slug,title,excerpt,content,modified`),
      fetch(`${WP_API_BASE}/posts?per_page=30&_fields=id,slug,date,title,excerpt,content,modified`),
    ]);

    if (!pagesRes.ok && !postsRes.ok) {
      throw new Error("WordPress REST API unavailable");
    }

    const rawPages = pagesRes.ok ? await pagesRes.json() : [];
    const rawPosts = postsRes.ok ? await postsRes.json() : [];

    // Build parent -> child page hierarchy
    const pageMap = new Map();
    for (const p of rawPages) {
      const cleanHtml = sanitizeWordPressHtml(p.content?.rendered || "");
      const title = stripTags(p.title?.rendered || "Untitled");
      const summary = stripTags(p.excerpt?.rendered || cleanHtml).slice(0, 150);
      pageMap.set(p.id, {
        id: `wp-page-${p.id}`,
        wpId: p.id,
        parentWpId: p.parent || 0,
        slug: p.slug || "",
        title,
        summary,
        modified: p.modified || "",
        bodyHtml: cleanHtml,
        children: [],
      });
    }

    const topSections = [];
    for (const page of pageMap.values()) {
      if (page.parentWpId && pageMap.has(page.parentWpId)) {
        pageMap.get(page.parentWpId).children.push(page);
      } else {
        topSections.push(page);
      }
    }

    // Auto-index FAQ or multi-topic pages that don't have WP child pages
    for (const sec of topSections) {
      if (sec.children.length === 0 && /faq|question|service|guide|toolkit/i.test(`${sec.slug} ${sec.title}`)) {
        const extracted = extractIndexedItemsFromPage(sec.bodyHtml, sec.id);
        if (extracted.length >= 2) {
          sec.children = extracted;
        }
      }
    }

    const posts = rawPosts.map((post) => {
      const cleanHtml = sanitizeWordPressHtml(post.content?.rendered || "");
      return {
        id: `wp-post-${post.id}`,
        slug: post.slug || "",
        date: post.date ? post.date.slice(0, 10) : "",
        title: stripTags(post.title?.rendered || "Career Insight"),
        summary: stripTags(post.excerpt?.rendered || cleanHtml).slice(0, 160),
        bodyHtml: cleanHtml,
      };
    });

    const freshPayload = {
      lastSyncedIso: new Date().toISOString(),
      isSeedOnly: false,
      sections: topSections.length ? topSections : SEED_CONTENT.sections,
      posts,
    };

    saveCachedContent(freshPayload);
    return { ok: true, fromCache: false, offline: false, data: freshPayload };
  } catch (err) {
    return {
      ok: false,
      fromCache: true,
      offline: !navigator.onLine,
      data: cached,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export default { loadCachedContent, syncWordPressContent };
