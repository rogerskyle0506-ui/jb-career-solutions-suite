/**
 * @file    core/config/brand.config.js
 * @purpose Single source of truth for JB Career Solutions branding, contact
 *          endpoints, career-stage metadata, package ladder, anonymous GA4
 *          analytics events, and SEO metadata.
 * @version 0.2.0 (Phase 1 — Website Résumé Scorecard Priority)
 *
 * Update prices, URLs, or branding values here once so the website scorecard,
 * branded PDF report, WordPress plugin, and future mobile app stay in sync.
 */

export const BRAND_CONFIG = Object.freeze({
  suite: Object.freeze({
    name: "JB Career Solutions — Free Résumé Scorecard & Suite",
    version: "0.2.0",
    phase: "Phase 1 — Website Scorecard",
    locale: "en-CA",
    maintainer: "Rabbit Productions",
  }),

  brand: Object.freeze({
    companyName: "JB Career Solutions",
    shortName: "JB Career",
    appDisplayName: "JB Career Solutions",
    androidAppId: "com.jbcareersolutions.app",
    tagline: "Strategy Before Documents",
    headline: "Free Canadian Résumé Scorecard",
    subheadline:
      "Immediate, recruiter-led feedback on your résumé—built for professionals across Canada, with zero email wall and full privacy.",
    googleRating: "5.0",
    region: "Canada",
  }),

  contact: Object.freeze({
    websiteUrl: "https://jbcareersolutions.com",
    servicesUrl: "https://jbcareersolutions.com/services/",
    resumeServicesUrl: "https://jbcareersolutions.com/services/",
    coachingUrl: "https://jbcareersolutions.com/services/",
    blogUrl: "https://jbcareersolutions.com/",
    contactUrl: "https://jbcareersolutions.com/contact/",
    discoveryCallUrl: "https://jbcareersolutions.com/contact/",
    privacyPolicyUrl: "https://jbcareersolutions.com/privacy-policy/",
    email: "jermaine@jbcareersolutions.com",
    phoneDisplay: "1-866-944-8190",
    phoneHref: "tel:+18669448190",
    instagramHandle: "@jbcareersolutionscanada",
  }),

  /**
   * Executive black, gold, and cream palette.
   * Synchronized with web/styles/tokens.css.
   */
  palette: Object.freeze({
    obsidian: "#0D0D0E",
    charcoal: "#171719",
    graphite: "#26262A",
    gold: "#C8A24A",
    goldBright: "#DFC072",
    goldDeep: "#8A6820",
    cream: "#F6F1E7",
    ivory: "#FCF9F3",
    stone: "#DED6C5",
    ink: "#1A1A1C",
    mutedInk: "#54504A",
  }),

  turnaround: Object.freeze({
    standardBusinessDays: "2–3 business days",
    rushFeeCad: 100,
    rushLabel: "24-hour expedited service (+$100 CAD)",
    currency: "CAD",
  }),

  /**
   * Optional career-stage selector options requested by JB Career Solutions.
   * Scoring thresholds adapt to each stage in core/config/rubric.config.json.
   */
  careerStages: Object.freeze([
    Object.freeze({
      id: "recent_graduate",
      label: "Recent Graduate",
      shortDescription: "Students, new grads, and early-career professionals (0–3 years).",
    }),
    Object.freeze({
      id: "experienced_professional",
      label: "Experienced Professional",
      shortDescription: "Mid-career specialists and individual contributors (3–10+ years).",
    }),
    Object.freeze({
      id: "career_changer",
      label: "Career Changer",
      shortDescription: "Transitioning into a new industry, function, or target role.",
    }),
    Object.freeze({
      id: "manager",
      label: "Manager",
      shortDescription: "Team leads, supervisors, and people or operations managers.",
    }),
    Object.freeze({
      id: "executive",
      label: "Executive",
      shortDescription: "Directors, VPs, and C-Suite leaders driving organizational strategy.",
    }),
    Object.freeze({
      id: "newcomer_canada",
      label: "Newcomer to Canada",
      shortDescription: "Internationally trained professionals aligning credentials to the Canadian market.",
    }),
  ]),

  /**
   * Service ladder indexed from jbcareersolutions.com/services/.
   * Shown ONLY after the user has received full, meaningful feedback.
   */
  packages: Object.freeze({
    resumeAndBranding: Object.freeze([
      Object.freeze({
        id: "career-launch-kit",
        name: "Career Launch Kit",
        careerStages: Object.freeze(["recent_graduate"]),
        experienceRange: "0–3 Years",
        audience: "Students, recent graduates, and early-career professionals ready to stand out.",
        resumeOnlyPriceCad: 99,
        fullPackagePriceCad: 179,
        fullPackageName: "Full Career Launch Kit",
        badge: null,
        url: "https://jbcareersolutions.com/services/",
      }),
      Object.freeze({
        id: "momentum-builder",
        name: "Momentum Builder",
        careerStages: Object.freeze(["experienced_professional", "career_changer", "newcomer_canada"]),
        experienceRange: "3–10 Years",
        audience: "Experienced professionals, career changers, and internationally trained talent positioning for Canadian roles.",
        resumeOnlyPriceCad: 199,
        fullPackagePriceCad: 349,
        fullPackageName: "Career Branding Package",
        badge: "Most Popular",
        url: "https://jbcareersolutions.com/services/",
      }),
      Object.freeze({
        id: "executive-ready",
        name: "Executive Ready",
        careerStages: Object.freeze(["manager"]),
        experienceRange: "10+ Years / Management",
        audience: "Managers and senior professionals pursuing leadership opportunities.",
        resumeOnlyPriceCad: 349,
        fullPackagePriceCad: 499,
        fullPackageName: "Executive Branding Package",
        badge: null,
        url: "https://jbcareersolutions.com/services/",
      }),
      Object.freeze({
        id: "c-suite-signature",
        name: "C-Suite Signature",
        careerStages: Object.freeze(["executive"]),
        experienceRange: "Director · VP · C-Suite",
        audience: "Senior leaders who need an executive résumé and full leadership brand.",
        resumeOnlyPriceCad: 799,
        fullPackagePriceCad: 999,
        fullPackageName: "VIP Branding Package",
        badge: null,
        url: "https://jbcareersolutions.com/services/",
      }),
    ]),

    coaching: Object.freeze([
      Object.freeze({
        id: "career-clarity",
        name: "Career Clarity",
        duration: "1 focused 60-minute session",
        priceCad: 150,
        bestFor: "Clarifying target roles, transferable positioning, and immediate priorities.",
        badge: null,
        url: "https://jbcareersolutions.com/services/",
      }),
      Object.freeze({
        id: "career-momentum",
        name: "Career Momentum",
        duration: "4-week 1:1 coaching",
        priceCad: 599,
        bestFor: "Structured strategy and accountability for career change or advancement.",
        badge: "Most Popular",
        url: "https://jbcareersolutions.com/services/",
      }),
      Object.freeze({
        id: "leadership-momentum",
        name: "Leadership Momentum",
        duration: "8-week leadership coaching",
        priceCad: 999,
        bestFor: "Managers and senior professionals navigating leadership transitions.",
        badge: null,
        url: "https://jbcareersolutions.com/services/",
      }),
    ]),

    freeResources: Object.freeze([
      Object.freeze({
        id: "free-discovery-call",
        name: "Free 30-Minute Discovery Call",
        description: "A calm, no-pressure conversation about your target roles and next step.",
        url: "https://jbcareersolutions.com/contact/",
      }),
      Object.freeze({
        id: "career-corner-blog",
        name: "Insights from Career Corner",
        description: "Practical Canadian job search, résumé, and LinkedIn guidance from JB Career Solutions.",
        url: "https://jbcareersolutions.com/",
      }),
    ]),
  }),

  /**
   * Privacy-first Google Analytics / MonsterInsights event contract.
   * CRITICAL: Never transmit résumé text, filenames, names, emails, or any PII.
   */
  analytics: Object.freeze({
    enabled: true,
    strictNoPii: true,
    events: Object.freeze({
      assessmentCompleted: "scorecard_assessment_completed",
      reportDownloaded: "scorecard_report_downloaded",
      discoveryCallClicked: "scorecard_discovery_call_clicked",
      serviceClicked: "scorecard_service_clicked",
      unreadableFileDetected: "scorecard_unreadable_file",
    }),
    allowedAnonymousParams: Object.freeze([
      "career_stage",
      "score_band",
      "has_job_posting",
      "file_type",
      "recommended_service_id",
      "cta_location",
    ]),
  }),

  seo: Object.freeze({
    pageTitle: "Free Canadian Résumé Scorecard | JB Career Solutions",
    metaDescription:
      "Get instant, recruiter-led feedback on your résumé in your browser. Built for Canadian résumé standards with ATS, impact, grammar, and job-alignment checks—free and private.",
    canonicalUrl: "https://jbcareersolutions.com/free-resume-scorecard/",
    ogLocale: "en_CA",
  }),

  privacy: Object.freeze({
    publicScanMode: "client-side-only",
    requireEmailForScore: false,
    storePublicUploads: false,
    externalAiApisUsed: false,
    guidanceDisclaimer:
      "This scorecard evaluates the clarity, structure, and presentation of your résumé document using transparent, deterministic rules. It is practical recruiter-informed guidance—not a judgment of your personal potential or a prediction of hiring success.",
  }),

  /**
   * Parked Phase 2 configuration (Standalone App & Self-Hosted Updater).
   * Kept modular so Phase 1 stays lightweight for jbcareersolutions.com.
   */
  phase2App: Object.freeze({
    primaryManifestUrl: "https://jbcareersolutions.com/app/update-manifest.json",
    devFallbackManifestUrl: "",
    checkCooldownHours: 12,
    useETagConditionalRequests: true,
    tabs: Object.freeze([
      Object.freeze({ id: "home", label: "Home", route: "/home" }),
      Object.freeze({ id: "scorecard", label: "Scorecard", route: "/scorecard" }),
      Object.freeze({ id: "services", label: "Services", route: "/services" }),
      Object.freeze({ id: "blog", label: "Career Corner", route: "/blog" }),
      Object.freeze({ id: "about", label: "About", route: "/about" }),
      Object.freeze({ id: "profile", label: "Book / Profile", route: "/profile" }),
    ]),
  }),
});

export default BRAND_CONFIG;
