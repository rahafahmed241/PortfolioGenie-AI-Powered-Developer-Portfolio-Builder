// Design + content vocabulary for PortfolioGenie.
import { DEFAULT_PDF_TEMPLATE, PDF_TEMPLATES } from './pdfTemplates'

export const SPECIALTIES = [
  'Front-End',
  'Back-End',
  'Full-Stack',
  'Mobile',
  'UI/UX',
  'Data/AI',
  'DevOps',
  'Game Dev',
]

export const LEVELS = ['Student', 'Junior', 'Mid-level', 'Senior', 'Lead']

export const SKILL_POOL = [
  'React', 'TypeScript', 'Next.js', 'Vue', 'Svelte', 'Tailwind', 'Node.js', 'Python',
  'Django', 'Go', 'Rust', 'Java', 'Spring', 'PostgreSQL', 'MongoDB', 'GraphQL', 'AWS',
  'Docker', 'Kubernetes', 'Swift', 'Kotlin', 'Flutter', 'React Native', 'Figma',
  'PyTorch', 'TensorFlow', 'Pandas', 'Three.js', 'dbt', 'Supabase',
]

export const LAYOUTS = [
  { id: 'spotlight', name: 'Spotlight', blurb: 'Oversized name, accent bar, projects as full-width rows.' },
  { id: 'sidebar', name: 'Sidebar', blurb: 'Fixed left column for identity and contact, content on the right.' },
  { id: 'minimal', name: 'Minimal', blurb: 'Centered, airy, typography-first. Nothing shouts.' },
  { id: 'grid', name: 'Grid', blurb: 'Projects in a card grid — great for visual or mobile work.' },
  { id: 'terminal', name: 'Terminal', blurb: 'Monospace, dark, engineer-flavoured. Reads like a shell.' },
  {
    id: 'center-stage',
    name: 'Center Stage',
    premium: true,
    blurb: 'A centred portrait inside a slowly turning ring of light, serif headline, floating skill icons, section nav.',
  },
  {
    id: 'creative-motion',
    name: 'Creative Motion',
    premium: true,
    blurb: 'Oversized kinetic type, a running marquee and sections that reveal as you scroll.',
  },
  {
    id: 'glass',
    name: 'Glass',
    premium: true,
    blurb: 'Frosted panels floating over drifting gradients, soft edges, one warm accent.',
  },
  {
    id: 'dev-terminal',
    name: 'Developer Terminal',
    premium: true,
    blurb: 'A shell window that types itself out, monospace sections, project cards that lift on hover.',
  },
  {
    id: 'elegant-studio',
    name: 'Elegant Studio',
    premium: true,
    blurb: 'A light magazine: serif display, hairline rules, generous white space, wide project rows.',
  },
  {
    id: 'blueprint',
    name: 'Blueprint',
    premium: true,
    blurb: 'A drafting sheet — grid paper, a spec sheet title block and numbered project plates.',
  },
]

/** Layouts drawn by the premium renderer (a real page, not the 1000px canvas). */
export const PREMIUM_LAYOUTS = LAYOUTS.filter((l) => l.premium).map((l) => l.id)

export function isPremiumLayout(id) {
  return PREMIUM_LAYOUTS.includes(id)
}

export const PALETTES = [
  { id: 'ink', name: 'Ink & Lime', primary: '#12121A', accent: '#C6F04E', bg: '#FAF9F4' },
  { id: 'violet', name: 'Violet Studio', primary: '#5B3DF5', accent: '#FF7A59', bg: '#F7F5FF' },
  { id: 'forest', name: 'Deep Forest', primary: '#12463A', accent: '#E4C55B', bg: '#F4F7F2' },
  { id: 'midnight', name: 'Midnight', primary: '#E8E8FF', accent: '#7CFFCB', bg: '#0E0E16' },
  { id: 'clay', name: 'Warm Clay', primary: '#7A2E1E', accent: '#F2B544', bg: '#FBF3EA' },
  { id: 'ocean', name: 'Ocean', primary: '#0B3E63', accent: '#4FD1C5', bg: '#F0F7FB' },
  { id: 'mono', name: 'Mono', primary: '#1A1A1A', accent: '#1A1A1A', bg: '#FFFFFF' },
  { id: 'rose', name: 'Rose Quartz', primary: '#6B2144', accent: '#FFB3C7', bg: '#FFF5F8' },
  { id: 'neon', name: 'Neon Arcade', primary: '#F5F3FF', accent: '#FF3EA5', bg: '#12061F' },
  { id: 'sand', name: 'Desert Sand', primary: '#453022', accent: '#D97706', bg: '#FBF6EE' },
  // Premium-template palettes. `primary` doubles as a solid block of colour in
  // some designs, so it is kept dark enough to carry light text.
  { id: 'signal', name: 'Signal', primary: '#141414', accent: '#FF4A1C', bg: '#F7F5F0' },
  { id: 'lumen', name: 'Lumen Glass', primary: '#EDE9FF', accent: '#7CF5D2', bg: '#0B0A16' },
  { id: 'console', name: 'Console', primary: '#DFF3E6', accent: '#45F08C', bg: '#060A09' },
  { id: 'atelier', name: 'Atelier', primary: '#1E1710', accent: '#B98A2E', bg: '#FBF8F2' },
  { id: 'drafting', name: 'Drafting Sheet', primary: '#0E2A47', accent: '#1F6BFF', bg: '#F1F4F8' },
]

const proj = (name, description, tech) => ({ name, description, tech, url: '', repo: '' })

function tpl(id, name, style, specialty, layout, colors, blurb, sample) {
  return { id, name, style, specialty, layout, colors, blurb, data: sample }
}

const BASE_TEMPLATES = [
  tpl('atlas', 'Atlas', 'minimal', 'Full-Stack', 'minimal', PALETTES[0],
    'Quiet, confident, and built around the writing. Ideal for senior engineers who let the work talk.',
    {
      name: 'Your Name', title: 'Full-Stack Engineer', level: 'Senior',
      bio: 'I build products end to end — typed APIs on one side, interfaces that feel instant on the other. Ten years shipping for teams of two to two hundred.',
      skills: ['TypeScript', 'Node.js', 'React', 'PostgreSQL', 'AWS'],
      projects: [
        proj('Ledgerline', 'A double-entry accounting API handling 40M transactions a month with sub-50ms p99 reads.', ['TypeScript', 'PostgreSQL', 'Redis']),
        proj('Fieldnote', 'Offline-first inspection app used by 2,300 technicians in areas with no signal.', ['React Native', 'SQLite', 'Node.js']),
      ],
      experience: [{ role: 'Staff Engineer', company: 'Northwind', period: '2021 — now', description: 'Led the platform team through a monolith-to-services split with zero downtime.' }],
    }),

  tpl('prism', 'Prism', 'bold', 'UI/UX', 'spotlight', PALETTES[1],
    'A big colour-blocked hero and generous type. Made for designers who ship their own front-end.',
    {
      name: 'Your Name', title: 'Product Designer & Front-End', level: 'Mid-level',
      bio: 'I design interfaces and then build them, so nothing gets lost in the handoff. Systems thinking, obsessive about motion and contrast.',
      skills: ['Figma', 'React', 'Tailwind', 'Design Systems', 'Accessibility'],
      projects: [
        proj('Halo DS', 'A 60-component design system adopted by four product teams, cutting UI build time by a third.', ['Figma', 'React', 'Storybook']),
        proj('Orbit', 'Analytics dashboard redesign — task completion up 28% in usability testing.', ['React', 'D3', 'Tailwind']),
      ],
      experience: [{ role: 'Product Designer', company: 'Lumen Studio', period: '2022 — now', description: 'Own design for the core web app and its design system.' }],
    }),

  tpl('monolith', 'Monolith', 'dark', 'Back-End', 'sidebar', PALETTES[3],
    'Dark, structured, technical. A sidebar that keeps contact details one glance away.',
    {
      name: 'Your Name', title: 'Back-End Engineer', level: 'Senior',
      bio: 'Distributed systems, boring technology, and databases that stay up. I care about latency budgets and clear failure modes.',
      skills: ['Go', 'Kubernetes', 'PostgreSQL', 'gRPC', 'Terraform'],
      projects: [
        proj('Relay', 'Event pipeline moving 900M messages a day with exactly-once delivery guarantees.', ['Go', 'Kafka', 'Kubernetes']),
        proj('Vault-ops', 'Secrets rotation service that removed 100% of long-lived credentials.', ['Go', 'AWS', 'Terraform']),
      ],
      experience: [{ role: 'Platform Engineer', company: 'Cobalt Systems', period: '2020 — now', description: 'Owned the migration from VMs to a managed Kubernetes platform.' }],
    }),

  tpl('pocket', 'Pocket', 'playful', 'Mobile', 'grid', PALETTES[5],
    'Card-based project grid with strong imagery slots — built for app showcases.',
    {
      name: 'Your Name', title: 'Mobile Developer', level: 'Mid-level',
      bio: 'I ship iOS and Android apps that feel native on both. Five apps in the store, one of them in the top 100 of its category.',
      skills: ['Swift', 'Kotlin', 'React Native', 'SwiftUI', 'Firebase'],
      projects: [
        proj('Tidepool', 'Habit tracker with 120k downloads and a 4.8 star average across both stores.', ['Swift', 'SwiftUI', 'CloudKit']),
        proj('Kettle', 'Recipe app with on-device ingredient recognition.', ['Kotlin', 'Compose', 'ML Kit']),
      ],
      experience: [{ role: 'Mobile Engineer', company: 'Fern Apps', period: '2021 — now', description: 'Sole mobile engineer for two consumer products.' }],
    }),

  tpl('tensor', 'Tensor', 'dark', 'Data/AI', 'terminal', PALETTES[8],
    'A terminal-flavoured layout for ML engineers. Monospace, gradient accents, no filler.',
    {
      name: 'Your Name', title: 'ML Engineer', level: 'Senior',
      bio: 'I take models from notebook to production: evaluation harnesses, data pipelines, inference cost that stays inside the budget.',
      skills: ['Python', 'PyTorch', 'dbt', 'Airflow', 'AWS'],
      projects: [
        proj('Ranker', 'Learning-to-rank model that lifted search click-through by 11% in production.', ['Python', 'PyTorch', 'Redis']),
        proj('Provenance', 'Data lineage tool tracking every transform across 400 dbt models.', ['Python', 'dbt', 'Snowflake']),
      ],
      experience: [{ role: 'ML Engineer', company: 'Meridian', period: '2022 — now', description: 'Built the ranking and evaluation stack for the discovery surface.' }],
    }),

  tpl('quill', 'Quill', 'editorial', 'Front-End', 'spotlight', PALETTES[4],
    'Editorial serif-adjacent rhythm with warm paper tones. Reads well for writers who code.',
    {
      name: 'Your Name', title: 'Front-End Engineer', level: 'Mid-level',
      bio: 'I build accessible interfaces and write about the craft. Performance budgets, semantic HTML, and CSS I actually understand.',
      skills: ['React', 'TypeScript', 'CSS', 'Accessibility', 'Vite'],
      projects: [
        proj('Syllabus', 'Open-source course platform with 8k monthly learners and a 98 Lighthouse score.', ['Next.js', 'PostgreSQL', 'Vercel']),
        proj('Marginalia', 'Annotation library that works with screen readers and keyboard only.', ['TypeScript', 'Web Components']),
      ],
      experience: [{ role: 'Front-End Engineer', company: 'Papertrail', period: '2021 — now', description: 'Lead front-end for the publishing editor.' }],
    }),

  tpl('cadence', 'Cadence', 'minimal', 'Front-End', 'sidebar', PALETTES[6],
    'Pure monochrome. Strict grid, hairline rules, zero decoration. Unmistakably deliberate.',
    {
      name: 'Your Name', title: 'Front-End Developer', level: 'Junior',
      bio: 'Early-career developer with a strong eye for detail. Currently deep in component architecture and testing.',
      skills: ['JavaScript', 'React', 'Vitest', 'CSS', 'Git'],
      projects: [
        proj('Meter', 'Realtime dashboard for a local solar installer — 120 panels charted live.', ['React', 'WebSockets', 'Chart.js']),
        proj('Typewise', 'Typing trainer with adaptive drills and per-key heatmaps.', ['TypeScript', 'Vite']),
      ],
      experience: [{ role: 'Front-End Developer', company: 'Harbor Digital', period: '2024 — now', description: 'Build and maintain customer-facing marketing sites.' }],
    }),

  tpl('foundry', 'Foundry', 'bold', 'DevOps', 'grid', PALETTES[2],
    'Structured and industrial. Great for infrastructure people who like a clear diagram.',
    {
      name: 'Your Name', title: 'DevOps Engineer', level: 'Senior',
      bio: 'I make deployments boring: reproducible builds, fast rollbacks, and alerts nobody has to mute.',
      skills: ['Kubernetes', 'Terraform', 'Go', 'AWS', 'Prometheus'],
      projects: [
        proj('Anvil', 'Internal developer platform that cut new-service setup from two weeks to a day.', ['Kubernetes', 'Go', 'Backstage']),
        proj('Sentry-duty', 'Alert routing that cut on-call pages by 60%.', ['Prometheus', 'Python', 'PagerDuty']),
      ],
      experience: [{ role: 'DevOps Engineer', company: 'Ironworks', period: '2019 — now', description: 'Run the platform that 90 engineers deploy on.' }],
    }),

  tpl('arcade', 'Arcade', 'playful', 'Game Dev', 'terminal', PALETTES[9],
    'Retro-tinged, high energy. For games, graphics and real-time work.',
    {
      name: 'Your Name', title: 'Game Developer', level: 'Mid-level',
      bio: 'Gameplay systems, shaders, and the small details that make a game feel good to hold.',
      skills: ['C#', 'Unity', 'Three.js', 'GLSL', 'Blender'],
      projects: [
        proj('Driftline', 'Arcade racer with 40k players on itch.io and a custom vehicle physics model.', ['Unity', 'C#', 'Blender']),
        proj('Shaderpack', 'Open-source collection of 30 stylised vertex and post-process shaders.', ['GLSL', 'Three.js']),
      ],
      experience: [{ role: 'Gameplay Programmer', company: 'Mothlight Games', period: '2022 — now', description: 'Ship gameplay and UI systems for a live mobile title.' }],
    }),

  tpl('lantern', 'Lantern', 'editorial', 'Data/AI', 'minimal', PALETTES[7],
    'Soft warm neutrals with a story-first structure. Good for research and analytics work.',
    {
      name: 'Your Name', title: 'Data Analyst', level: 'Mid-level',
      bio: 'I turn messy operational data into decisions people actually make. SQL, dashboards, and a lot of careful questions.',
      skills: ['SQL', 'Python', 'dbt', 'Looker', 'Pandas'],
      projects: [
        proj('Churn Study', 'Cohort analysis that identified a 9% churn driver in the onboarding flow.', ['SQL', 'Python', 'Looker']),
        proj('Ops Pulse', 'Weekly operations dashboard now used in three departments.', ['dbt', 'BigQuery']),
      ],
      experience: [{ role: 'Data Analyst', company: 'Clearwater', period: '2023 — now', description: 'Analytics partner to the operations and support teams.' }],
    }),

  tpl('summit', 'Summit', 'bold', 'Full-Stack', 'spotlight', PALETTES[5],
    'Deep blue hero, teal accents, bold statements. A strong pick for founders who code.',
    {
      name: 'Your Name', title: 'Full-Stack Developer', level: 'Mid-level',
      bio: 'Indie developer. I find the problem, build the thing, and grow it to the point where it pays rent.',
      skills: ['Next.js', 'Supabase', 'TypeScript', 'Stripe', 'PostgreSQL'],
      projects: [
        proj('Shipyard', 'SaaS boilerplate with 700 paying customers.', ['Next.js', 'Supabase', 'Stripe']),
        proj('Postcard', 'Tiny tool for sending physical postcards — 12k sent.', ['Svelte', 'Node.js', 'Print API']),
      ],
      experience: [{ role: 'Founder', company: 'Independent', period: '2021 — now', description: 'Built and run two profitable products solo.' }],
    }),

  tpl('botanica', 'Botanica', 'minimal', 'Mobile', 'sidebar', PALETTES[2],
    'Calm greens and soft edges. Works beautifully for health, wellbeing and lifestyle apps.',
    {
      name: 'Your Name', title: 'Mobile Developer', level: 'Junior',
      bio: 'Flutter developer focused on calm, accessible interfaces for health products.',
      skills: ['Flutter', 'Dart', 'Firebase', 'Figma'],
      projects: [
        proj('Breathe', 'Guided breathing app with 25k installs and offline audio.', ['Flutter', 'Firebase']),
        proj('Mend', 'Physio exercise tracker built with a clinic in Valencia.', ['Flutter', 'SQLite']),
      ],
      experience: [{ role: 'Mobile Developer', company: 'Verdant Labs', period: '2024 — now', description: 'Build and ship the Android and iOS clients.' }],
    }),

  tpl('center-stage', 'Center Stage', 'dramatic', 'Full-Stack', 'center-stage',
    { id: 'stage', name: 'Stage', primary: '#F2EFE4', accent: '#B8FF3C', bg: '#08080D' },
    'A dark stage: one enormous portrait inside a turning ring of light, a serif headline, floating skill icons and a nav that follows you down the page.',
    {
      name: 'Amara Okafor', title: 'Full-Stack Engineer', level: 'Senior', specialty: 'Full-Stack',
      location: 'Lisbon, Portugal',
      bio: 'I build the parts people feel and the parts they never notice — interfaces that stay quiet until you need them, and services that hold up when the traffic actually arrives. Nine years, mostly in product teams of five to fifty.',
      skills: ['TypeScript', 'React', 'Node.js', 'PostgreSQL', 'AWS', 'Figma'],
      projects: [
        proj('Northlight', 'A scheduling engine that lets 40,000 clinicians swap shifts without a single phone call. Cut admin time per ward by 31%.', ['TypeScript', 'Node.js', 'PostgreSQL']),
        proj('Slowroom', 'Real-time collaboration for architects — 60fps cursors over drawings that weigh 200MB.', ['React', 'WebSockets', 'Rust']),
        proj('Paper Trail', 'Open-source audit log viewer adopted by four public-sector teams.', ['TypeScript', 'SQLite']),
      ],
      experience: [
        { role: 'Staff Engineer', company: 'Northlight Health', period: '2022 — Present', description: 'Own the scheduling platform end to end, from the database schema to the keyboard shortcuts.' },
        { role: 'Senior Engineer', company: 'Fieldnote', period: '2019 — 2022', description: 'Built the offline sync layer that keeps 2,300 field devices consistent without a network.' },
      ],
      education: [
        { school: 'Instituto Superior Técnico', degree: 'MSc, Software Engineering', period: '2013 — 2015' },
      ],
      testimonials: [
        { quote: 'She rewrote our scheduling core in a quarter and it has not paged anyone since.', author: 'Head of Platform, Northlight' },
      ],
      links: {
        email: '',
        github: 'https://github.com/amaraokafor',
        linkedin: 'https://linkedin.com/in/amaraokafor',
        website: 'https://amara.dev',
      },
    }),

  /* ── Live Site templates ─────────────────────────────
     Preview-only samples. Choosing one carries the design, never this text. */

  tpl('creative-motion', 'Creative Motion', 'kinetic', 'UI/UX', 'creative-motion',
    { id: 'signal', name: 'Signal', primary: '#141414', accent: '#FF4A1C', bg: '#F7F5F0' },
    'Kinetic typography and scroll-triggered reveals. A design-forward front page for people whose work moves.',
    {
      name: 'Noor Haddad', title: 'Product Designer & Front-End', level: 'Mid-level', specialty: 'UI/UX',
      location: 'Amman, Jordan',
      bio: 'I design interfaces and then build them, so the motion survives the handoff. Most of my work lives where brand meets product: marketing sites that convert, dashboards that explain themselves.',
      skills: ['Figma', 'React', 'Framer Motion', 'Tailwind', 'Design Systems'],
      projects: [
        proj('Kinetic Type Lab', 'An open-source set of scroll-driven text components used by 400+ designers.', ['React', 'GSAP', 'TypeScript']),
        proj('Northbound', 'Rebrand and site for a logistics startup — trial signups up 34%.', ['Next.js', 'Figma', 'Sanity']),
      ],
      experience: [
        { role: 'Senior Product Designer', company: 'Daylight Studio', period: '2022 — Present', description: 'Lead design for two products and the studio’s own site.' },
        { role: 'Front-End Designer', company: 'Kite', period: '2020 — 2022', description: 'Built the component library and the marketing site.' },
      ],
      education: [{ school: 'University of Jordan', degree: 'BA, Visual Communication', period: '2015 — 2019' }],
      testimonials: [{ quote: 'Noor moves from Figma to production without the design losing a single pixel of intent.', author: 'Founder, Northbound' }],
      links: { email: '', github: 'https://github.com/noorhaddad', linkedin: 'https://linkedin.com/in/noorhaddad', website: 'https://noor.studio' },
    }),

  tpl('glass', 'Glass', 'glass', 'Front-End', 'glass',
    { id: 'lumen', name: 'Lumen Glass', primary: '#EDE9FF', accent: '#7CF5D2', bg: '#0B0A16' },
    'Frosted glass over drifting light. Calm, layered and modern — good for systems thinking and product work.',
    {
      name: 'Kenji Mori', title: 'Front-End Engineer', level: 'Senior', specialty: 'Front-End',
      location: 'Osaka, Japan',
      bio: 'I build design systems that teams actually adopt, and interfaces that stay fast under real traffic. Ten years between product design and front-end architecture.',
      skills: ['TypeScript', 'React', 'Tailwind', 'Storybook', 'Vitest', 'Accessibility'],
      projects: [
        proj('Aperture', 'A 90-component design system used across six products, cutting UI build time by 40%.', ['React', 'TypeScript', 'Storybook']),
        proj('Lighthouse Audit', 'Performance rescue for a retail storefront — LCP from 4.1s to 1.2s.', ['Next.js', 'Vercel', 'Sentry']),
      ],
      experience: [
        { role: 'Staff Front-End Engineer', company: 'Mure', period: '2021 — Present', description: 'Own the design system and the performance budget for the web app.' },
        { role: 'Front-End Engineer', company: 'Hoshi Labs', period: '2018 — 2021', description: 'Shipped the customer dashboard and its charts.' },
      ],
      education: [{ school: 'Osaka University', degree: 'BSc, Computer Science', period: '2011 — 2015' }],
      testimonials: [{ quote: 'The system Kenji built is the reason our six products still look like one company.', author: 'Head of Product, Mure' }],
      links: { email: '', github: 'https://github.com/kenjimori', linkedin: 'https://linkedin.com/in/kenjimori', website: 'https://kenji.dev' },
    }),

  tpl('dev-terminal', 'Developer Terminal', 'technical', 'Back-End', 'dev-terminal',
    { id: 'console', name: 'Console', primary: '#DFF3E6', accent: '#45F08C', bg: '#060A09' },
    'A shell that types itself out. Monospace, honest and technical — built for people who live in a terminal.',
    {
      name: 'Diego Ferreira', title: 'Platform Engineer', level: 'Senior', specialty: 'Back-End',
      location: 'Lisbon, Portugal',
      bio: 'Distributed systems, boring technology, and databases that stay up. I care about latency budgets, clear failure modes, and deploys nobody has to watch.',
      skills: ['Go', 'Kubernetes', 'PostgreSQL', 'Terraform', 'gRPC', 'Prometheus'],
      projects: [
        proj('relay', 'Event pipeline moving 900M messages a day with exactly-once delivery.', ['Go', 'Kafka', 'Kubernetes']),
        proj('vault-ops', 'Secrets rotation that removed 100% of long-lived credentials.', ['Go', 'AWS', 'Terraform']),
        proj('pgwatch', 'A tiny query profiler that found the three slow joins behind a 4x latency spike.', ['Go', 'PostgreSQL']),
      ],
      experience: [
        { role: 'Staff Platform Engineer', company: 'Cobalt Systems', period: '2020 — Present', description: 'Owned the migration from VMs to a managed Kubernetes platform.' },
        { role: 'Back-End Engineer', company: 'Norte', period: '2016 — 2020', description: 'Built the billing and reconciliation services.' },
      ],
      education: [{ school: 'Instituto Superior Técnico', degree: 'MSc, Distributed Systems', period: '2014 — 2016' }],
      testimonials: [{ quote: 'Diego made our deploys so boring that nobody talks about them any more. That is the compliment.', author: 'VP Engineering, Cobalt' }],
      links: { email: '', github: 'https://github.com/dferreira', linkedin: 'https://linkedin.com/in/dferreira', website: '' },
    }),

  tpl('elegant-studio', 'Elegant Studio', 'luxe', 'UI/UX', 'elegant-studio',
    { id: 'atelier', name: 'Atelier', primary: '#1E1710', accent: '#B98A2E', bg: '#FBF8F2' },
    'Light, editorial, unhurried. Serif display and wide project rows for brand and product design work.',
    {
      name: 'Claire Devereux', title: 'Art Director & UI/UX Lead', level: 'Lead', specialty: 'UI/UX',
      location: 'Montréal, Canada',
      bio: 'I lead design for brands that need both a voice and a system — the identity, then the product it lives inside. Fifteen years, from print to design operations.',
      skills: ['Art Direction', 'Design Systems', 'Figma', 'Typography', 'Brand Strategy'],
      projects: [
        proj('Maison Verre', 'Identity and commerce experience for a glassware house — 210k first-quarter visits.', ['Figma', 'Shopify', 'After Effects']),
        proj('Atelier Nord', 'Design system and editorial template for an architecture practice.', ['Figma', 'React', 'Contentful']),
      ],
      experience: [
        { role: 'Design Lead', company: 'Studio Devereux', period: '2019 — Present', description: 'Creative direction for brand and product engagements.' },
        { role: 'Senior Designer', company: 'Bureau', period: '2014 — 2019', description: 'Identity work for cultural and retail clients.' },
      ],
      education: [{ school: 'Université de Montréal', degree: 'BFA, Graphic Design', period: '2006 — 2010' }],
      testimonials: [{ quote: 'Claire gave us a brand we recognise and a system our team can actually run.', author: 'Managing Director, Maison Verre' }],
      links: { email: '', github: '', linkedin: 'https://linkedin.com/in/clairedevereux', website: 'https://devereux.studio' },
    }),

  tpl('blueprint', 'Blueprint', 'technical', 'DevOps', 'blueprint',
    { id: 'drafting', name: 'Drafting Sheet', primary: '#0E2A47', accent: '#1F6BFF', bg: '#F1F4F8' },
    'A drafting sheet: grid paper, a spec-sheet title block and numbered project plates. Precise by design.',
    {
      name: 'Sara El-Amin', title: 'Site Reliability Engineer', level: 'Senior', specialty: 'DevOps',
      location: 'Cairo, Egypt',
      bio: 'I measure before I change anything. Reliability work, incident response, and the dashboards that stop a small problem from becoming an outage.',
      skills: ['Kubernetes', 'Terraform', 'Prometheus', 'Go', 'AWS', 'Incident Response'],
      projects: [
        proj('Anvil', 'An internal developer platform that cut new-service setup from two weeks to a day.', ['Kubernetes', 'Go', 'Backstage']),
        proj('Sentry Duty', 'Alert routing and dedupe that cut on-call pages by 60%.', ['Prometheus', 'Python', 'PagerDuty']),
      ],
      experience: [
        { role: 'Senior SRE', company: 'Ironworks', period: '2021 — Present', description: 'Run the platform that 90 engineers deploy on.' },
        { role: 'DevOps Engineer', company: 'Nile Data', period: '2018 — 2021', description: 'Built the CI/CD pipeline and the first observability stack.' },
      ],
      education: [{ school: 'Cairo University', degree: 'BSc, Computer Engineering', period: '2012 — 2016' }],
      testimonials: [{ quote: 'Sara reduced our pager volume by more than half and never once broke production doing it.', author: 'Director of Engineering, Ironworks' }],
      links: { email: '', github: 'https://github.com/saraelamin', linkedin: 'https://linkedin.com/in/saraelamin', website: '' },
    }),
]

/*
 * Metadata that is not part of the visual sample: which kind of design it is
 * (`kind`), and whether it is one of the premium website experiences. `kind` is
 * the single category used by the Templates page AND the builder, so the two can
 * never drift apart again.
 */
const TEMPLATE_META = {
  // Live Site: a premium, immersive website drawn as a real page — section nav,
  // scroll tracking, rich animation. It is a website output, not a PDF one.
  'center-stage': { kind: 'live', premium: true },
  'creative-motion': { kind: 'live', premium: true, bestFor: ['UI/UX', 'Front-End'] },
  glass: { kind: 'live', premium: true, bestFor: ['UI/UX', 'Front-End'] },
  'dev-terminal': { kind: 'live', premium: true, bestFor: ['Back-End', 'DevOps'] },
  'elegant-studio': { kind: 'live', premium: true, bestFor: ['UI/UX'] },
  blueprint: { kind: 'live', premium: true, bestFor: ['DevOps', 'Back-End'] },

  // A "best for" hint is only added where the design itself carries a signal —
  // a technical sheet suits infrastructure, a magazine suits design-led work.
  // It is a suggestion, never a rule: every template works for every field.
  tensor: { bestFor: ['Data/AI'] },
  lantern: { bestFor: ['Data/AI'] },
  monolith: { bestFor: ['Back-End'] },
  foundry: { bestFor: ['DevOps'] },
  prism: { bestFor: ['UI/UX'] },
  quill: { bestFor: ['Front-End'] },
  pocket: { bestFor: ['Mobile'] },
  botanica: { bestFor: ['Mobile'] },
  arcade: { bestFor: ['Game Dev'] },
}

export const TEMPLATES = BASE_TEMPLATES.map((t) => ({
  ...t,
  // Every classic template is a static design: it is drawn once and nothing on
  // it moves. Only the premium templates are Live Sites.
  kind: 'static',
  premium: false,
  bestFor: [],
  ...(TEMPLATE_META[t.id] || {}),
}))

/**
 * One taxonomy, used by the Templates page and by the builder, so both always
 * show the same set under the same name.
 *
 * Three kinds of design exist, and each template belongs to exactly one:
 *  - static: a classic website design. The page is drawn once; nothing moves.
 *  - live:   a premium, immersive page — section nav, scroll tracking, motion.
 *  - pdf:    a document or slide design, listed in data/pdfTemplates.js. These
 *            are the only designs that appear inside a downloaded PDF; no
 *            website design ever does.
 */
export const KIND_OPTIONS = [
  { id: 'static', label: 'Static Website' },
  { id: 'live', label: 'Live Site' },
  { id: 'pdf', label: 'PDF' },
]

export const KIND_LABEL = { static: 'Static Website', live: 'Live Site' }

export const KIND_NOTE =
  'A Static Website is one of the classic designs: the page is written once and nothing on it moves. A Live Site is a premium, immersive page — a sticky section nav, scroll tracking and rich animation. Both publish as a real website with its own link and QR code. A PDF template is a document or slide design: it is what your downloaded file looks like, and it is never the design of your website.'

export const PDF_NOTE =
  'PDFs have their own templates, chosen in the builder when the output is PDF or Both: three portrait document designs and three landscape slide decks. A website design never appears inside the PDF — the two are separate designs, and the downloaded file is exactly the layout you previewed.'

/** One line under the shelf heading, in the same words on both pages. */
export const SHELF_NOTE = {
  static: 'Classic designs: the page is written once and nothing on it moves.',
  live: 'Live Sites: a real page with a sticky section nav, scroll tracking and rich animation.',
}

/**
 * The shelf a draft's own first-step choices point at — the single place that
 * decides it, so the builder can never show a set that disagrees with step 1.
 *   PDF                       → no template at all (the PDF has no design)
 *   Website/Both + Static     → the classic Static Website designs
 *   Website/Both + Dynamic    → the premium Live Site designs
 */
export function shelfFor(output, webType) {
  if (output === 'pdf') return null
  return webType === 'dynamic' ? 'live' : 'static'
}

export function templatesForShelf(shelf) {
  return shelf ? TEMPLATES.filter((t) => t.kind === shelf) : []
}

/** True when this layout belongs on that shelf. */
export function layoutOnShelf(layout, shelf) {
  if (!shelf) return true
  return shelf === 'live' ? isPremiumLayout(layout) : !isPremiumLayout(layout)
}

/** The webType that always matches a template's own kind. */
export function webTypeForTemplate(template) {
  return template?.premium ? 'dynamic' : 'static'
}

/**
 * Drafts saved before the two shelves were tied to step 1 can hold a Live Site
 * layout next to webType 'static'. That pair is impossible now, and joining it up
 * changes nothing anyone can see, so it is corrected on load.
 *
 * The opposite pair — a classic design kept on Dynamic for its live GitHub strip —
 * is deliberately left alone: the design and the strip both survive, and the
 * template step says which set that choice points at instead of quietly taking
 * either one away.
 */
export function alignWebTypeToLayout(draft) {
  if (!draft || draft.output === 'pdf') return draft
  if (isPremiumLayout(draft.layout) && draft.webType !== 'dynamic') return { ...draft, webType: 'dynamic' }
  return draft
}

const STYLE_LABELS = {
  minimal: 'Minimal',
  bold: 'Bold',
  dark: 'Dark',
  editorial: 'Editorial',
  playful: 'Playful',
  dramatic: 'Dramatic',
  kinetic: 'Kinetic',
  glass: 'Glass',
  technical: 'Technical',
  luxe: 'Luxe',
}

// A style is offered if any design uses it — website, Live Site or PDF — so a
// PDF template can never carry a style with no chip to reach it.
export const STYLE_OPTIONS = Object.keys(STYLE_LABELS)
  .filter(
    (id) =>
      TEMPLATES.some((t) => t.style === id) || PDF_TEMPLATES.some((t) => t.style === id),
  )
  .map((id) => ({ id, label: STYLE_LABELS[id] }))

export const THEMES = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
]

export function emptyPortfolio() {
  return {
    name: '',
    title: '',
    specialty: 'Front-End',
    level: 'Mid-level',
    location: '',
    bio: '',
    skills: [],
    projects: [],
    experience: [],
    education: [],
    testimonials: [],
    links: { email: '', github: '', linkedin: '', website: '' },
    phone: '',
    // Contact details stay off the public page until the owner says otherwise.
    showEmail: false,
    showPhone: false,
    githubUser: '',
  }
}

export function newPortfolioDraft() {
  return {
    id: null,
    slug: null,
    output: 'web',
    webType: 'static',
    layout: 'spotlight',
    pdfTemplate: DEFAULT_PDF_TEMPLATE,
    colors: { ...PALETTES[0] },
    logo: '',
    listed: false,
    hosted: true,
    data: emptyPortfolio(),
    revised: {},
    published: false,
  }
}

/**
 * A template is a *look*, never content. The sample data on the Templates page is
 * preview-only: choosing a template carries its layout and colours into the
 * builder and leaves the person's own content exactly as they had it.
 */
export function templateToDraft(template) {
  const d = newPortfolioDraft()
  d.layout = template.layout
  d.colors = { ...template.colors }
  return d
}

/** Just the design parts, for applying a template over an existing draft. */
export function templateDesign(template) {
  return { layout: template.layout, colors: { ...template.colors } }
}

/** True when a draft holds anything the person actually wrote. */
export function hasContent(data) {
  if (!data) return false
  const text = [data.name, data.title, data.bio, data.location].some((v) => (v || '').trim())
  return Boolean(
    text ||
      (data.skills || []).length ||
      (data.projects || []).length ||
      (data.experience || []).length ||
      (data.education || []).length ||
      (data.testimonials || []).length,
  )
}

export function slugify(text) {
  const base = (text || 'portfolio')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28)
  return base || 'portfolio'
}

export function makeSlug(name) {
  const rand = Math.random().toString(36).slice(2, 6)
  return `${slugify(name)}-${rand}`
}
