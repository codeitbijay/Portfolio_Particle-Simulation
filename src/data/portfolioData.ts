export interface VerifiedStat {
  id: string;
  value: number;
  suffix: string;
  prefix?: string;
  label: string;
  detail: string;
}

export interface ProfessionalDomain {
  id: string;
  index: string;
  title: string;
  shortLabel: string;
  headline: string;
  summary: string;
  deliverables: string[];
  tools: string[];
  accentHex: string;
}

export interface MethodologyPhase {
  id: string;
  index: string;
  title: string;
  summary: string;
  detail: string;
  visualMode: 'wave' | 'grid' | 'nodes' | 'bars' | 'flow' | 'pulse';
}

export interface ProjectCaseStudy {
  id: string;
  index: string;
  title: string;
  category: string;
  organization: string;
  period: string;
  tagline: string;
  problem: string;
  solution: string;
  impact: string;
  tools: string[];
  schematic: 'dashboard' | 'automation' | 'intranet' | 'training' | 'pipeline' | 'astronomy';
}

export interface ExperienceItem {
  id: string;
  year: string;
  period: string;
  company: string;
  role: string;
  location: string;
  logo?: string;
  logoAlt?: string;
  summary: string;
  highlights: string[];
  noteAfter?: string;
}

export type SkillCategory =
  | 'All'
  | 'Analytics & BI'
  | 'Training & LMS'
  | 'Quality & Governance'
  | 'Recruitment & Platforms';

export interface SkillItem {
  id: string;
  name: string;
  category: Exclude<SkillCategory, 'All'>;
  levelLabel: string;
  appliedIn: string;
  description: string;
}

export interface CertificationItem {
  id: string;
  title: string;
  issuer: string;
  track: string;
}

export interface EducationItem {
  id: string;
  degree: string;
  institution: string;
  period: string;
  focus: string;
}

export interface RecommendationItem {
  id: string;
  index: string;
  author: string;
  initials: string;
  role: string;
  date: string;
  relationship: string;
  highlightTag: string;
  quote: string;
}

export const ASSETS = {
  portrait: '/assets/aistudio/IMG_20250915_165636_129369b6.jpg',
  usTechLogo: '/assets/aistudio/Ustech-sol-png-04-Artboard-1-Copy-2_416feb84.png',
  collaberaLogo: '/assets/aistudio/collabera-talent-solutions-original-removebg-preview_9443b67a.png',
} as const;

export const PROFILE = {
  name: 'Bijay Pal',
  role: 'Training & Quality Analyst',
  location: 'Noida, India',
  regions: 'Global · Remote & On-site',
  email: 'imbijaypal016@gmail.com',
  linkedin: 'https://www.linkedin.com/in/bijaypal-lion',
  linkedinRecommendations:
    'https://www.linkedin.com/in/bijaypal-lion/details/recommendations/?detailScreenTabIndex=0',
  linkedinDisplay: 'linkedin.com/in/bijaypal-lion',
  heroHeadline: 'Capability you can see in the numbers.',
  heroSubhead:
    'I identify performance gaps, automate operational workflows, and design data-backed learning systems for global teams.',
  descriptors: [
    'Training Needs Identification (TNI)',
    'Power BI & Microsoft Fabric Analytics',
    'ISO & CMMI Quality Governance',
    'Power Automate & SharePoint Systems',
  ],
  aboutLead:
    "I don't just train people. I build capability, strengthen processes, and turn learning into measurable performance.",
  aboutStory: [
    'I started my journey on the other side of the table — as an IT recruiter, curious, ambitious, and full of questions. Working under tight enterprise SLAs shaped how I approach capability building, quality standards, and people growth.',
    'Today, I operate at the intersection of Training, Quality, and Data at US Tech Solutions across Noida, Hyderabad, and USA operations — analyzing performance trends, quality scores, and operational data to uncover capability gaps and build practical, floor-ready learning solutions.',
  ],
  corePillars: [
    'One-on-one coaching focused on process mastery and measurable lift',
    'Training Needs Identification (TNI) grounded in quality and KPI data',
    'Interactive audio-visual modules, lesson plans, and instructor guides',
    'End-to-end course evaluations, leadership assessments, and high-visibility initiatives',
  ],
} as const;

export const VERIFIED_STATS: VerifiedStat[] = [
  {
    id: 'corporate-exp',
    value: 3,
    suffix: '+',
    label: 'Years corporate experience',
    detail: 'Across enterprise recruitment, training, quality & analytics',
  },
  {
    id: 'people-trained',
    value: 1500,
    suffix: '+',
    label: 'People trained till date',
    detail: 'Floor-ready cohorts across international delivery teams',
  },
  {
    id: 'content-hours',
    value: 100,
    suffix: '+',
    label: 'Hours of training delivered',
    detail: 'Workshops, interactive modules & 1-on-1 coaching',
  },
  {
    id: 'tat-reduction',
    value: 30,
    suffix: '%',
    prefix: '-',
    label: 'Task turnaround time',
    detail: 'Per-task TAT reduction via Power Automate workflows',
  },
];

export const PROFESSIONAL_DOMAINS: ProfessionalDomain[] = [
  {
    id: 'training',
    index: '01',
    title: 'Training & TNI',
    shortLabel: 'Training',
    headline: 'Targeted learning built from real floor diagnostics.',
    summary:
      'Perform Training Needs Identification (TNI) using performance trends and quality scores, then craft customized curricula, lesson plans, instructor guides, and audio-visual learning experiences.',
    deliverables: [
      'Recruitment-focused onboarding & upskilling workshops',
      '1-on-1 coaching sessions targeting individual performance gaps',
      'Interactive Moodle LMS modules and course outcome evaluations',
    ],
    tools: ['Moodle LMS', 'TNI Diagnostics', 'Curriculum Design', 'Instructional Guides'],
    accentHex: '#635bff',
  },
  {
    id: 'quality',
    index: '02',
    title: 'Quality & Compliance',
    shortLabel: 'Quality',
    headline: 'Audit-ready rigor without slowing teams down.',
    summary:
      'Run structured quality audits, mock call assessments, and continuous improvement cycles aligned with ISO, CMMI, and GDPR governance requirements.',
    deliverables: [
      'Mock call calibration & structured quality scorecards',
      'ISO & CMMI compliance tracking and audit-ready documentation',
      'Monthly bottom-performer identification and recovery roadmaps',
    ],
    tools: ['ISO & CMMI', 'Quality Audits', 'GDPR Compliance', 'Mock Assessments'],
    accentHex: '#7c74ff',
  },
  {
    id: 'analytics',
    index: '03',
    title: 'Data & Business Intelligence',
    shortLabel: 'Data & BI',
    headline: 'Better capability decisions start with better insights.',
    summary:
      'Design and deploy Power BI dashboards that translate operational data, KPI trends, and license utilization into clear executive decisions and ROI visibility.',
    deliverables: [
      'KPI monitoring dashboards supporting ISO/CMMI audits',
      'Tool & job-board license utilization and ROI reporting',
      'Workforce and sourcing channel analytics for leadership',
    ],
    tools: ['Power BI', 'Microsoft Fabric', 'Microsoft Excel', 'KPI Modeling'],
    accentHex: '#4f46e5',
  },
  {
    id: 'automation',
    index: '04',
    title: 'Workflow Automation',
    shortLabel: 'Automation',
    headline: 'Eliminating repetitive manual work at the root.',
    summary:
      'Architect no-code and low-code Microsoft ecosystem solutions — from automated Power Automate pipelines to a dedicated SharePoint intranet hub for Training and Quality Control.',
    deliverables: [
      'Power Automate flows reducing task turnaround time by 30%',
      'SharePoint intranet portal for QC & Training operations',
      'Automated reporting triggers and structured intake forms',
    ],
    tools: ['Power Automate', 'SharePoint', 'Low-Code Portals', 'Process Mapping'],
    accentHex: '#8b5cf6',
  },
  {
    id: 'recruitment',
    index: '05',
    title: 'Enterprise Recruitment',
    shortLabel: 'Recruitment',
    headline: 'Grounded in real frontline hiring experience.',
    summary:
      'Managed end-to-end IT and non-IT contingent staffing for global enterprise accounts under tight SLAs, serving as point of contact for major job portals and candidate assessments.',
    deliverables: [
      'Enterprise delivery for Duke Energy, World Bank, TIAA & DISH Networks',
      'Zero escalations through structured candidate engagement at Collabera',
      'POC for Indeed, ZipRecruiter, Monster+ and LinkedIn platforms',
    ],
    tools: ['ATS & HRIS', 'Indeed / ZipRecruiter', 'Monster+ / LinkedIn', 'Technical Screening'],
    accentHex: '#5b52f5',
  },
  {
    id: 'improvement',
    index: '06',
    title: 'Process Improvement',
    shortLabel: 'Improvement',
    headline: 'Closing the loop between insight, people, and systems.',
    summary:
      'Bridge leadership objectives and daily execution across Noida, Hyderabad, and USA teams by turning recurring friction points into repeatable standard operating practices.',
    deliverables: [
      'Cross-functional gap analysis across global delivery centers',
      'Pre-boarding, VPN, HRIS, and onboarding workflow coordination',
      'Leadership performance evaluations and ROI reviews',
    ],
    tools: ['Root Cause Analysis', 'SOP Architecture', 'Stakeholder Alignment', 'ROI Reviews'],
    accentHex: '#635bff',
  },
];

export const METHODOLOGY_PHASES: MethodologyPhase[] = [
  {
    id: 'diagnose',
    index: '01',
    title: 'Diagnose',
    summary: 'Uncover real gaps from quality scores & operational KPIs.',
    detail: 'Training Needs Identification (TNI) powered by floor audits and monthly performance trends.',
    visualMode: 'wave',
  },
  {
    id: 'design',
    index: '02',
    title: 'Design',
    summary: 'Turn complex processes into clear, engaging learning assets.',
    detail: 'Structured lesson plans, instructor guides, audio-visual content, and Moodle LMS tracks.',
    visualMode: 'grid',
  },
  {
    id: 'deliver',
    index: '03',
    title: 'Deliver',
    summary: 'Run practical, floor-ready cohorts and 1-on-1 coaching.',
    detail: '1,500+ professionals trained across 100+ hours of hands-on workshops and call calibrations.',
    visualMode: 'nodes',
  },
  {
    id: 'audit',
    index: '04',
    title: 'Audit',
    summary: 'Measure adherence through mock calls and ISO/CMMI checks.',
    detail: 'Structured evaluations and ISO/CMMI compliance governance across global teams.',
    visualMode: 'bars',
  },
  {
    id: 'automate',
    index: '05',
    title: 'Automate',
    summary: 'Remove manual bottlenecks with Power Automate & SharePoint.',
    detail: 'Streamlined QC & Training workflows reducing per-task turnaround time by 30%.',
    visualMode: 'flow',
  },
  {
    id: 'sustain',
    index: '06',
    title: 'Sustain',
    summary: 'Track ROI, license usage, and bottom-performer recovery.',
    detail: 'Live Power BI dashboards keeping capability gains visible to leadership every month.',
    visualMode: 'pulse',
  },
];

export const PROJECT_CASE_STUDIES: ProjectCaseStudy[] = [
  {
    id: 'global-tni-program',
    index: '01',
    title: 'Global Recruitment Training & TNI',
    category: 'Learning & Development',
    organization: 'US Tech Solutions',
    period: '2026 – Present',
    tagline: '1,500+ professionals trained through 100+ hours of floor-ready content.',
    problem:
      'Fast-moving staffing teams across India and the USA needed practical, repeatable capability programs rather than generic slide decks.',
    solution:
      'Built an end-to-end TNI cycle combining mock call assessments, 1-on-1 coaching, audio-visual learning materials, lesson plans, instructor guides, and Moodle LMS modules.',
    impact:
      'Trained 1,500+ learners across 100+ hours of delivered training content while serving as POC for Indeed, ZipRecruiter, Monster+, and LinkedIn.',
    tools: ['Moodle LMS', 'TNI', '1-on-1 Coaching', 'Audio-Visual Content'],
    schematic: 'training',
  },
  {
    id: 'sharepoint-qc-portal',
    index: '02',
    title: 'QC & Training Intranet Portal',
    category: 'Internal / Intranet Platform',
    organization: 'US Tech Solutions',
    period: '2026 – Present',
    tagline: 'Central no-code/low-code hub for Quality Control and Training operations.',
    problem:
      'Training resources, SOP updates, audit templates, and quality communications lacked a single self-service internal home for recruiters and leads.',
    solution:
      'Designed and built a dedicated no-code/low-code intranet portal on SharePoint tailored for the Quality Control and Training department.',
    impact:
      'Established a single source of truth for learning content, compliance documentation, and process guidelines across regional sites.',
    tools: ['SharePoint', 'Information Architecture', 'No-Code / Low-Code', 'Content Governance'],
    schematic: 'intranet',
  },
  {
    id: 'bi-iso-suite',
    index: '03',
    title: "ISO / CMMI / KPI's - BI Intelligence Suite",
    category: 'Business Intelligence',
    organization: 'US Tech Solutions',
    period: '2026 – Present',
    tagline: 'Unified Power BI visibility for quality audits, KPI governance, and tool ROI.',
    problem:
      'Quality metrics, ISO/CMMI compliance checkpoints, bottom-performer tracking, and portal license utilization were fragmented across spreadsheets and regional teams.',
    solution:
      'Designed and deployed structured Power BI dashboards consolidating operational KPIs, monthly bottom-performer diagnostics, and job-board utilization analytics across Noida, Hyderabad, and USA operations.',
    impact:
      'Enabled leadership to pinpoint Training Needs (TNI) early, sustain ISO/CMMI audit readiness, and optimize job-board and license ROI.',
    tools: ['Power BI', 'Microsoft Excel', 'ISO & CMMI', 'KPI Modeling'],
    schematic: 'dashboard',
  },
  {
    id: 'power-automate-ops',
    index: '04',
    title: 'Power Automate Workflow Engine',
    category: 'Process Automation',
    organization: 'US Tech Solutions',
    period: '2026 – Present',
    tagline: 'Automated recurring quality and training tasks with 30% faster turnaround.',
    problem:
      'Repetitive manual coordination, report routing, and status tracking consumed valuable coaching and audit bandwidth across operations.',
    solution:
      'Engineered automated multi-step workflows using Microsoft Power Automate to streamline notifications, audit handoffs, and routine operational tasks.',
    impact:
      'Reduced task turnaround time (TAT) by 30% per task, freeing capacity for high-value coaching and process improvement.',
    tools: ['Power Automate', 'Microsoft 365', 'Workflow Design', 'Operational QA'],
    schematic: 'automation',
  },
  {
    id: 'enterprise-talent-ops',
    index: '05',
    title: 'Enterprise IT Recruitment & Compliance Knowledge / Hands-On Experience',
    category: 'Talent Operations',
    organization: 'US Tech Solutions & Collabera',
    period: '2023 – 2025',
    tagline: 'Zero-escalation candidate experience under strict enterprise SLAs.',
    problem:
      'High-volume and niche technical hiring for major enterprise clients demanded tight SLA adherence alongside rigorous GDPR and ATS data compliance.',
    solution:
      'Combined workforce analytics, sourcing channel insights, structured technical screenings, and tight pre-boarding/HRIS/VPN coordination across Duke Energy, World Bank, TIAA, and DISH Networks.',
    impact:
      'Achieved zero escalations during the hiring process at Collabera while maintaining audit-ready ATS records and SLA precision.',
    tools: ['ATS / HRIS', 'Workforce Analytics', 'GDPR Compliance', 'Technical Screening'],
    schematic: 'pipeline',
  },
  {
    id: 'panstarrs-citizen-science',
    index: '06',
    title: 'Pan-STARRS Asteroid Search Campaign',
    category: 'Data Analysis & Science',
    organization: 'Space Generation Advisory Council',
    period: 'Nov – Dec 2020',
    tagline: 'Analyzing deep-sky astronomical imagery to spot moving near-Earth objects.',
    problem:
      'Identifying faint moving celestial bodies across sequential Pan-STARRS Observatory image sets requires disciplined pattern recognition and precision verification.',
    solution:
      'Participated as a Project Citizen Scientist, systematically inspecting astronomical imagery frames for orbital motion signatures.',
    impact:
      'Contributed to four preliminary asteroid discoveries during the international campaign.',
    tools: ['Astronomical Imagery', 'Pattern Analysis', 'Pan-STARRS Data', 'Verification'],
    schematic: 'astronomy',
  },
];

export const EXPERIENCE_TIMELINE: ExperienceItem[] = [
  {
    id: 'ustech-tq',
    year: '2026',
    period: 'January 2026 – Present',
    company: 'US Tech Solutions',
    role: 'Training & Quality Executive',
    location: 'Noida, Uttar Pradesh, India · Noida, Hyderabad & USA Ops',
    logo: ASSETS.usTechLogo,
    logoAlt: 'US Tech Solutions logo',
    summary:
      'Leading training delivery, quality assurance, BI reporting, and workflow automation initiatives across multi-region operations.',
    highlights: [
      'Oversee training and quality initiatives across Noida, Hyderabad, and USA operations.',
      'Conduct Training Needs Identification (TNI) using performance data, quality scores, and operational insights.',
      'Deliver recruitment-focused workshops, mock call assessments, quality audits, and 1-on-1 coaching.',
      'Design and deploy Power BI dashboards supporting ISO/CMMI compliance and KPI monitoring.',
      'Automated manual workflows using Power Automate, reducing task turnaround time (TAT) by 30% per task.',
      'Built a no-code/low-code SharePoint intranet portal for the Quality Control and Training department.',
      'Generate monthly bottom-performer reports, review tool/license ROI, and act as POC for Indeed, ZipRecruiter, Monster+, and LinkedIn.',
    ],
    noteAfter: 'Independent freelance engagements between corporate roles',
  },
  {
    id: 'ustech-recruiter',
    year: '2025',
    period: 'April 2025 – July 2025',
    company: 'US Tech Solutions',
    role: 'Information Technology Recruiter',
    location: 'India',
    logo: ASSETS.usTechLogo,
    logoAlt: 'US Tech Solutions logo',
    summary:
      'Delivered contingent IT and non-IT talent for flagship enterprise clients using recruitment analytics and tight SLA execution.',
    highlights: [
      'Managed contingent workforce recruitment for Duke Energy, World Bank, TIAA, and DISH Networks under tight SLAs.',
      'Analyzed hiring data, recruitment dashboards, and sourcing channel metrics to guide leadership recommendations.',
      'Built and managed technical talent pipelines, candidate assessments, and end-to-end stakeholder coordination.',
      'Maintained accurate ATS records and audit-ready documentation for data integrity and compliance.',
    ],
    noteAfter: 'Independent freelance engagements between corporate roles',
  },
  {
    id: 'collabera-recruiter',
    year: '2023',
    period: 'June 2023 – September 2024',
    company: 'Collabera',
    role: 'Information Technology Recruiter',
    location: 'India',
    logo: ASSETS.collaberaLogo,
    logoAlt: 'Collabera logo',
    summary:
      'Owned full-lifecycle technical recruitment from sourcing to onboarding with structured analytics and zero hiring escalations.',
    highlights: [
      'Managed high-volume and niche technical recruitment using workforce analytics, channel insights, and market research.',
      'Maintained ATS data integrity and audit-ready documentation aligned with GDPR and internal compliance standards.',
      'Coordinated pre-boarding and onboarding workflows including HRIS updates, access requests, VPN setup, and asset logistics.',
      'Conducted skill-based assessments and technical interviews with structured candidate evaluation records.',
      'Elevated candidate experience through disciplined engagement, resulting in zero escalations during the hiring process.',
    ],
  },
  {
    id: 'ntpc-intern',
    year: '2022',
    period: 'June 2022 – August 2022',
    company: 'NTPC Limited',
    role: 'Vocational Specialist — Intern',
    location: 'Talcher, Odisha, India',
    summary:
      'Industrial engineering exposure inside large-scale thermal power plant operations and electrical safety systems.',
    highlights: [
      'Gained practical exposure to thermal power plant operations, electrical and protection systems.',
      'Studied coal handling, turbines, boilers, industrial instrumentation, and plant safety protocols.',
    ],
  },
  {
    id: 'sgac-scientist',
    year: '2020',
    period: 'November 2020 – December 2020',
    company: 'Space Generation Advisory Council',
    role: 'Project Citizen Scientist',
    location: 'India',
    summary:
      'Applied observational data analysis to Pan-STARRS Observatory datasets during an international asteroid search campaign.',
    highlights: [
      'Analyzed astronomical imagery from the Pan-STARRS Observatory to detect near-Earth object candidates.',
      'Contributed to four preliminary asteroid discoveries.',
    ],
  },
];

export const SKILL_CATEGORIES: SkillCategory[] = [
  'All',
  'Analytics & BI',
  'Training & LMS',
  'Quality & Governance',
  'Recruitment & Platforms',
];

export const SKILLS_MATRIX: SkillItem[] = [
  {
    id: 'power-bi',
    name: 'Power BI',
    category: 'Analytics & BI',
    levelLabel: 'Microsoft Certified',
    appliedIn: 'ISO/CMMI & KPI Dashboards',
    description: 'End-to-end KPI modeling, bottom-performer insights, and executive ROI visualization.',
  },
  {
    id: 'ms-fabric',
    name: 'Microsoft Fabric',
    category: 'Analytics & BI',
    levelLabel: 'Microsoft Certified',
    appliedIn: 'End-to-End Analytics Architecture',
    description: 'Certified Fabric Analytics Engineer skillset for unified data pipelines and reporting.',
  },
  {
    id: 'ms-excel',
    name: 'Microsoft Excel',
    category: 'Analytics & BI',
    levelLabel: 'Certified Data Prep',
    appliedIn: 'Operational Audits & License ROI',
    description: 'Data cleaning, structured analysis, and monthly performance trend diagnostics.',
  },
  {
    id: 'power-automate',
    name: 'Power Automate',
    category: 'Analytics & BI',
    levelLabel: '30% TAT Reduction',
    appliedIn: 'Automated QC & Reporting Flows',
    description: 'Automated manual operational tasks, cutting turnaround time by 30% per task.',
  },
  {
    id: 'training-tni',
    name: 'Training & TNI',
    category: 'Training & LMS',
    levelLabel: '1,500+ Trained',
    appliedIn: 'Global Ops Upskilling',
    description: 'Data-backed Training Needs Identification, curriculum design, and floor-ready delivery.',
  },
  {
    id: 'content-delivery',
    name: 'Content Making & Delivery',
    category: 'Training & LMS',
    levelLabel: '100+ Hours Delivered',
    appliedIn: 'Workshops & Instructor Guides',
    description: 'Interactive audio-visual modules, lesson plans, learning activities, and live facilitation.',
  },
  {
    id: 'moodle-lms',
    name: 'Moodle LMS',
    category: 'Training & LMS',
    levelLabel: 'LMS Operations',
    appliedIn: 'Structured Learning Tracks',
    description: 'Course structuring, assessment workflows, and evaluation tracking across cohorts.',
  },
  {
    id: 'coaching',
    name: '1-on-1 Performance Coaching',
    category: 'Training & LMS',
    levelLabel: 'Multi-Region',
    appliedIn: 'Noida, Hyderabad & USA Ops',
    description: 'Individualized feedback loops, mock call calibrations, and bottom-performer turnaround.',
  },
  {
    id: 'iso-cmmi',
    name: 'ISO & CMMI Governance',
    category: 'Quality & Governance',
    levelLabel: 'Audit Ready',
    appliedIn: 'Quality Control & BI Compliance',
    description: 'Aligning operational KPIs, audits, and reporting standards with ISO and CMMI frameworks.',
  },
  {
    id: 'quality-compliance',
    name: 'Quality & GDPR Compliance',
    category: 'Quality & Governance',
    levelLabel: 'Zero Escalations',
    appliedIn: 'ATS Integrity & Mock Audits',
    description: 'Process audits, mock call scoring, and GDPR-aligned documentation controls.',
  },
  {
    id: 'sharepoint',
    name: 'SharePoint Intranet',
    category: 'Quality & Governance',
    levelLabel: 'Low-Code Portal',
    appliedIn: 'QC & Training Internal Hub',
    description: 'No-code/low-code intranet architecture centralizing SOPs, templates, and learning hubs.',
  },
  {
    id: 'job-portals',
    name: 'Job Boards & ATS / HRIS',
    category: 'Recruitment & Platforms',
    levelLabel: 'Platform POC',
    appliedIn: 'Indeed · ZipRecruiter · Monster+ · LinkedIn',
    description: 'License ROI review, enterprise sourcing channels, and pre-boarding/HRIS coordination.',
  },
];

export const CERTIFICATIONS: CertificationItem[] = [
  {
    id: 'cert-fabric',
    title: 'Microsoft Certified: Fabric Analytics Engineer Associate',
    issuer: 'Microsoft',
    track: 'Data & Analytics Engineering',
  },
  {
    id: 'cert-pbi',
    title: 'Microsoft Certified: Power BI Data Analyst Associate',
    issuer: 'Microsoft',
    track: 'Business Intelligence',
  },
  {
    id: 'cert-e2e-fabric',
    title: 'Introduction to End-to-End Analytics Using Microsoft Fabric',
    issuer: 'Microsoft',
    track: 'Analytics Architecture',
  },
  {
    id: 'cert-excel',
    title: 'Preparing Data for Analysis with Microsoft Excel',
    issuer: 'Microsoft',
    track: 'Data Preparation',
  },
  {
    id: 'cert-mlsa',
    title: 'Microsoft Learn Student Ambassador',
    issuer: 'Microsoft',
    track: 'Technical Leadership & Community',
  },
];

export const EDUCATION: EducationItem[] = [
  {
    id: 'btech',
    degree: 'Bachelor of Technology (B.Tech), Electrical and Electronics Engineering',
    institution: 'Government College of Engineering, Keonjhar',
    period: '2019 – 2023',
    focus: 'Engineering systems, analytical problem-solving, and industrial fundamentals',
  },
  {
    id: 'school',
    degree: '10+2 ISC / ICSE — Science',
    institution: "Desouza's School",
    period: '2007 – 2019',
    focus: 'Core mathematics, physics, and scientific foundations',
  },
];

export const RECOMMENDATIONS: RecommendationItem[] = [
  {
    id: 'rec-shubham',
    index: '01',
    author: 'Shubham Jena',
    initials: 'SJ',
    role: 'SAP PS/MM/SD S/4HANA · Part Time Writer',
    date: 'November 12, 2024',
    relationship: 'Worked with Bijay on different teams',
    highlightTag: 'Leadership & Execution',
    quote:
      "Bijay is one of the hardest working lad you would ever come across. I have worked with him on various robotics projects when he was the president of RAW. I would highly recommend him. If you're looking for a people's person, a techie, and a go-getter, then he is the one because he has it all.",
  },
  {
    id: 'rec-raj',
    index: '02',
    author: 'Raj Ariyan Pradhan',
    initials: 'RP',
    role: 'Technocommercial Engineer',
    date: 'May 10, 2022',
    relationship: 'Studied together with Bijay',
    highlightTag: 'Domain Depth & Drive',
    quote:
      'Bijay is having exceptional depth knowledge on Space and management skills which reflects his motivation, will power and strong determination.',
  },
  {
    id: 'rec-rudy',
    index: '03',
    author: 'Rudy Gostowski',
    initials: 'RG',
    role: 'STEM Advocate & Mentor to Students',
    date: 'April 14, 2022',
    relationship: "Rudy was Bijay's mentor",
    highlightTag: 'Mentorship & Community',
    quote:
      'Bijay is a very dedicated young man. He has contributed to the community of new engineers and space enthusiasts. Bijay is well versed in the relevant topics. I recommend him for your programs.',
  },
];

export function generateResumeText(): string {
  return [
    'BIJAY PAL',
    'TRAINING & QUALITY ANALYST',
    'India | imbijaypal016@gmail.com | https://www.linkedin.com/in/bijaypal-lion',
    '',
    'KEY VERIFIED METRICS',
    '- 3+ Years of Corporate Experience',
    '- 1+ Year in Training & Quality',
    '- 1,500+ People Trained Till Date',
    '- 100+ Hours of Training Content Delivered',
    '- 30% Task Turnaround Time (TAT) Reduced via Power Automate',
    '- Zero Hiring Escalations at Collabera',
    '',
    'PROFESSIONAL SUMMARY',
    PROFILE.aboutLead,
    '',
    ...PROFILE.aboutStory,
    '',
    'CORE SKILLS',
    'Training · Content Making & Delivery · Quality & Compliance · SharePoint · Moodle LMS · Power BI · Microsoft Fabric · Power Automate · ISO & CMMI',
    '',
    'PROFESSIONAL EXPERIENCE',
    ...EXPERIENCE_TIMELINE.flatMap((exp) => [
      '',
      `${exp.company.toUpperCase()} | ${exp.role} | ${exp.location}`,
      exp.period,
      ...exp.highlights.map((h) => `• ${h}`),
    ]),
    '',
    'EDUCATION',
    ...EDUCATION.map((e) => `• ${e.degree} | ${e.institution} | ${e.period}`),
    '',
    'CERTIFICATIONS',
    ...CERTIFICATIONS.map((c) => `• ${c.title} (${c.issuer})`),
  ].join('\n');
}
