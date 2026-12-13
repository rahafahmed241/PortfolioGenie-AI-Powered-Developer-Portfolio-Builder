// The PDF templates. Unlike a website template a PDF template is a *document*
// design: A4 pages of type and images, laid out to the millimetre and exported
// exactly as previewed. Two families — long documents and slide decks.

/*
   One list, read by both places that offer a PDF template: the PDF gallery in
   the builder and the PDF shelf on the Templates page. Names, blurbs, the
   document/slide grouping, the page counts and the full preview all come from
   here through the shared card in components/pdf/PdfPreview.jsx, so adding,
   renaming or removing a template shows up in both at once.

   `style` is the design's character, described with the same vocabulary the
   website templates use, so the one Style filter can narrow PDF templates too
   instead of needing a second, confusing filter. `previewColors` is only the
   palette used for the sample thumbnail on the browse page — a real draft uses
   the palette its owner picked.
*/
export const PDF_TEMPLATES = [
  {
    id: 'column',
    kind: 'doc',
    name: 'Column',
    blurb: 'Two columns: a rail holding your photo, contact details and skills, with the writing beside it.',
    bestFor: 'Reads like a CV — best when experience matters most.',
    spread: ['rail', 'body'],
    style: 'editorial',
    previewColors: { primary: '#0B3E63', accent: '#4FD1C5', bg: '#F0F7FB' },
  },
  {
    id: 'editorial',
    kind: 'doc',
    name: 'Editorial',
    blurb: 'One column, generous margins, a serif name. Reads like a printed profile rather than a form.',
    bestFor: 'Good for design, writing and research work.',
    spread: ['name', 'body'],
    style: 'editorial',
    previewColors: { primary: '#1E1710', accent: '#B98A2E', bg: '#FBF8F2' },
  },
  {
    id: 'compact',
    kind: 'doc',
    name: 'Compact',
    blurb: 'A header band over a two-column body, so much more fits on each page.',
    bestFor: 'Long careers with many roles to list.',
    spread: ['band', 'two'],
    style: 'minimal',
    previewColors: { primary: '#12121A', accent: '#C6F04E', bg: '#FAF9F4' },
  },
  {
    id: 'stage',
    kind: 'slide',
    name: 'Stage',
    blurb: 'A big photo on the title slide, then one project per slide with room for a real image.',
    bestFor: 'Interviews and portfolio presentations.',
    spread: ['split', 'single'],
    style: 'dramatic',
    previewColors: { primary: '#E8E8FF', accent: '#7CFFCB', bg: '#0E0E16' },
  },
  {
    id: 'gallery',
    kind: 'slide',
    name: 'Gallery',
    blurb: 'Light and image-forward: two projects per slide, each with its own picture.',
    bestFor: 'Visual, product and front-end work.',
    spread: ['centred', 'pair'],
    style: 'minimal',
    previewColors: { primary: '#6B2144', accent: '#FFB3C7', bg: '#FFF5F8' },
  },
  {
    id: 'grid',
    kind: 'slide',
    name: 'Grid',
    blurb: 'Bold accent panels with four projects per slide in a numbered grid.',
    bestFor: 'Showing range across many small projects.',
    spread: ['block', 'quad'],
    style: 'bold',
    previewColors: { primary: '#141414', accent: '#FF4A1C', bg: '#F7F5F0' },
  },
]

/** `label` is the builder's short chip; `cardLabel` is the subcategory name on
 *  the browse page, so the two places group the same templates the same way. */
export const PDF_KINDS = [
  { id: 'doc', label: 'Documents', cardLabel: 'Document PDF', note: 'Portrait pages, as long as the content needs.' },
  { id: 'slide', label: 'Slides', cardLabel: 'Slide PDF', note: 'Landscape pages — one section per slide.' },
]

export const DEFAULT_PDF_TEMPLATE = 'column'

export function pdfTemplate(id) {
  return PDF_TEMPLATES.find((t) => t.id === id) || PDF_TEMPLATES[0]
}

export function pdfTemplatesOfKind(kind) {
  return PDF_TEMPLATES.filter((t) => t.kind === kind)
}

/** Preview-only content, used when the draft is still empty. Never copied in. */
export const PDF_SAMPLE = {
  name: 'Amara Okafor',
  title: 'Staff Software Engineer',
  specialty: 'Full-Stack',
  level: 'Senior',
  location: 'Lisbon, Portugal',
  bio: 'I build the scheduling and sync systems that quietly keep large teams moving. Twelve years across health, logistics and developer tooling, mostly on problems where the data has to stay correct when the network does not.',
  skills: ['TypeScript', 'React', 'Node.js', 'PostgreSQL', 'Go', 'AWS', 'Docker', 'GraphQL'],
  projects: [
    {
      name: 'Northlight Scheduling',
      description:
        'A shift-scheduling platform for 40 hospitals. Rewrote the conflict engine so a month of coverage resolves in under 200ms, and nurses can swap shifts without a coordinator.',
      tech: ['TypeScript', 'PostgreSQL', 'React'],
      url: 'northlight.health/platform',
    },
    {
      name: 'Fieldnote Sync',
      description:
        'Offline-first sync layer keeping 2,300 field devices consistent without a reliable network. Conflict resolution is deterministic, so two edits never silently lose a record.',
      tech: ['Go', 'SQLite', 'gRPC'],
      url: '',
    },
    {
      name: 'Ledger Lens',
      description:
        'An open-source reader for financial exports — turns a folder of statements into one queryable timeline.',
      tech: ['Python', 'DuckDB'],
      url: '',
    },
  ],
  experience: [
    { role: 'Staff Engineer', company: 'Northlight Health', startYear: '2022', description: '' },
    { role: 'Senior Engineer', company: 'Fieldnote', startYear: '2019', endYear: '2022' },
    { role: 'Engineer', company: 'Kite Labs', startYear: '2016', endYear: '2019' },
  ],
  education: [{ school: 'Instituto Superior Técnico', degree: 'MSc, Software Engineering', startYear: '2013', endYear: '2015' }],
  testimonials: [
    { quote: 'She rewrote our scheduling core in a quarter and it has not paged anyone since.', author: 'Head of Platform, Northlight' },
  ],
  links: {
    email: 'amara@okafor.dev',
    github: 'github.com/amaraokafor',
    linkedin: 'linkedin.com/in/amaraokafor',
    website: 'amara.dev',
  },
  phone: '',
}

/** A4, portrait for documents and landscape for slides. */
export function sheetSpec(templateId) {
  const kind = pdfTemplate(templateId).kind
  return kind === 'slide'
    ? { kind, size: 'A4 landscape', w: 297, h: 210, px: 1123 }
    : { kind, size: 'A4', w: 210, h: 297, px: 794 }
}
