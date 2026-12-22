/**
 * @file    tests/fixtures/sample-resumes.js
 * @purpose Sanitized, realistic Canadian sample résumés and a target job
 *          posting used to verify deterministic scoring, career-stage
 *          fairness, and Canadian English rules.
 * @version 1.0.0
 */

export const SAMPLE_RESUMES = {
  strongExperienced: {
    label: "Strong Experienced Professional (Canadian Standards)",
    careerStage: "experienced_professional",
    text: `
JORDAN TAYLOR
Toronto, ON | (416) 555-0148 | jordan.taylor@example.ca | linkedin.com/in/jordantaylor

PROFESSIONAL SUMMARY
Operations & Project Manager with 8+ years leading cross-functional service delivery and process improvement across Canadian financial and logistics organizations. Recognized for strengthening regulatory compliance, mentoring teams, and delivering measurable operational savings.

CORE COMPETENCIES
Project Management • Process Improvement • Stakeholder Management • Budget Management • Quality Assurance • Regulatory Compliance • Change Management • Power BI • Microsoft Excel • Risk Management

WORK EXPERIENCE

Senior Operations Manager | Maple Leaf Logistics | Toronto, ON
Mar 2021 – Present
• Led a cross-functional team of 18 staff across 3 regional hubs, improving on-time service delivery by 22% within 12 months.
• Streamlined standard operating procedures (SOPs) and audit-ready reporting, reducing quarterly compliance exceptions by 35%.
• Managed a $2.4M annual operating budget and negotiated vendor contracts that generated $180,000 in yearly cost savings.
• Mentored 4 team leads on performance management and client retention, lifting customer satisfaction scores to 94%.

Operations Coordinator | NorthStar Financial Services | Mississauga, ON
Jan 2018 – Feb 2021
• Coordinated enterprise-wide onboarding workflows for 120+ clients, cutting average turnaround time by 18%.
• Analysed service bottlenecks and partnered with IT leadership to automate weekly KPI dashboards in Power BI.
• Resolved complex client escalations while maintaining zero audit defects across 3 consecutive provincial reviews.

EDUCATION & CERTIFICATIONS
Bachelor of Commerce (BCom) | York University | Toronto, ON | 2017
Project Management Professional (PMP) | Project Management Institute | 2020
Lean Six Sigma Green Belt | 2019
`,
  },

  needsPolishNewcomer: {
    label: "Newcomer to Canada (Strong Global Background, Needs Canadian Polish)",
    careerStage: "newcomer_canada",
    text: `
PRIYA SHARMA
1245 King Street West, Apartment 402, Toronto, ON
Date of Birth: 14/05/1991 | Marital Status: Married
priya.sharma@example.com | 647-555-0192

OBJECTIVE
Seeking a challenging position where I can utilize my skills and grow as a hard worker and detail-oriented team player.

WORK EXPERIENCE

Accountant | Global Tech Solutions | Mumbai
03/2019 - 08/2023
• Responsible for handling monthly financial reports and tax compliance for corporate clients.
• Duties included organizing color-coded ledger files and analyzing center expenses.
• Responsible for assisting with payroll and accounts payable reconciliations.
• Helped with onboarding new junior staff and worked on client inquiries.

Junior Financial Analyst | Horizon Advisory | Mumbai
June 2016 to Feb 2019
• Responsible for preparing budget spreadsheets and analyzing labor costs.
• Assisted in preparing audit documentation for senior management.

EDUCATION
Master of Commerce (MCom) | University of Mumbai | 2016
WES Educational Credential Assessment (ECA) Completed – Canadian Equivalency Verified

References available upon request.
`,
  },

  recentGraduate: {
    label: "Recent Graduate (Early Career with Co-op & Projects)",
    careerStage: "recent_graduate",
    text: `
ALEX CHEN
Ottawa, ON | 613-555-0174 | alex.chen@example.ca

PROFESSIONAL SUMMARY
Bilingual Business Administration graduate with co-op experience in client relations, data analysis, and digital marketing. Focused on supporting fast-paced Canadian teams through clear reporting and customer service excellence.

SKILLS
Microsoft Excel • SQL • Data Analysis • Customer Service • Digital Marketing • Report Writing • Bilingual (English/French) • CRM

EXPERIENCE

Marketing & Analytics Co-op Student | Rideau Digital | Ottawa, ON
May 2025 – Dec 2025
• Analysed campaign performance across 15+ client accounts, identifying audience segments that improved engagement by 19%.
• Built automated weekly reporting templates in Microsoft Excel, saving the account team 5 hours per week.
• Collaborated with cross-functional designers and copywriters to launch 6 bilingual social media campaigns.

ACADEMIC PROJECTS
Capstone Retail Strategy Project | University of Ottawa | Jan 2025 – Apr 2025
• Conducted market research and stakeholder interviews with 40+ local shoppers to recommend an omnichannel customer retention plan.

EDUCATION
Bachelor of Commerce (BCom), Marketing | University of Ottawa | Ottawa, ON | 2025
`,
  },
};

export const SAMPLE_JOB_POSTING = `
Senior Operations & Project Manager — Toronto, ON (Hybrid)
We are looking for an experienced Senior Operations Manager to lead cross-functional initiatives and process improvement across our Canadian operations.

Key Responsibilities:
- Lead project management and change management initiatives across multiple regional sites.
- Oversee budget management, vendor management, and KPI reporting using Power BI and Microsoft Excel.
- Ensure regulatory compliance, quality assurance, and strong stakeholder management.
- Coach and mentor team leads to support continuous improvement and client retention.

Qualifications:
- 5+ years of operations management or project management experience.
- PMP or Lean Six Sigma certification is an asset.
- Strong data analysis, risk management, and executive communication skills.
`;
