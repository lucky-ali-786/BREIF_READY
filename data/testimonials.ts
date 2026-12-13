export interface TestimonialItem {
  id: string;
  quote: string;
  author: string;
  initials: string;
  role: string;
  company: string;
  avatar: string;
  categoryLabel: string;
  featureUsed: string;
  metricLabel: string;
  metricValue: string;
  beforeSummary: string;
  afterSummary: string;
  samplePresetId: string;
  row: 1 | 2;
}

export const TESTIMONIALS: TestimonialItem[] = [
  {
    id: 'aarav-mehta',
    quote:
      'Turns 4-minute Hinglish voice notes into verified deliverables in minutes.',
    author: 'Aarav Mehta',
    initials: 'AM',
    role: 'Founder',
    company: 'Kora Web Studio',
    avatar: '/assets/testimonials/aarav-mehta.jpg',
    categoryLabel: 'Web & Apps',
    featureUsed: 'Voice Note Intake & Quote-Lock',
    metricLabel: 'Intake time',
    metricValue: '2 days → 6 mins',
    beforeSummary:
      'Replaying long WhatsApp voice notes twice and manually typing pages, deadlines, and open questions into Docs.',
    afterSummary:
      'Transcribed voice note locally masked, 8 deliverables verified against exact quotes, and Draft 2 signed off the same evening.',
    samplePresetId: 'cafe-website',
    row: 1,
  },
  {
    id: 'maya-kulkarni',
    quote:
      'Flags vague phrases like "clean premium vibe" and drafts 1a/2b questions automatically.',
    author: 'Maya Kulkarni',
    initials: 'MK',
    role: 'Brand Designer',
    company: 'Studio Loom',
    avatar: '/assets/testimonials/maya-kulkarni.jpg',
    categoryLabel: 'Brand & Logo',
    featureUsed: 'Vagueness Guard & 1a/2b Resolver',
    metricLabel: 'Revision rounds',
    metricValue: '5 → 1',
    beforeSummary:
      'Starting visual concepts from subjective phrases like "modern" or "aesthetic" and absorbing unpaid redesign cycles.',
    afterSummary:
      'Caught 4 vague scope phrases before kickoff and locked style references and deliverables with one WhatsApp reply.',
    samplePresetId: 'streetwear-logo',
    row: 1,
  },
  {
    id: 'daniel-okafor',
    quote:
      'Clients tap answers on the 30-second reply link—no login, scope locked.',
    author: 'Daniel Okafor',
    initials: 'DO',
    role: 'Managing Partner',
    company: 'Northline Digital',
    avatar: '/assets/testimonials/daniel-okafor.jpg',
    categoryLabel: 'Agencies',
    featureUsed: '30s Client Reply Link',
    metricLabel: 'Client reply rate',
    metricValue: '48% → 92%',
    beforeSummary:
      'Chasing scattered email replies across three threads just to settle page count, CMS needs, and budget band.',
    afterSummary:
      'Sent a single mobile reply link that resolved every open gap and synced straight into the client brief history.',
    samplePresetId: 'cafe-website',
    row: 1,
  },
  {
    id: 'priya-nair',
    quote:
      'Every confirmed item links to the exact client quote. Zero scope debates.',
    author: 'Priya Nair',
    initials: 'PN',
    role: 'Lead Product Designer',
    company: 'Slatecraft',
    avatar: '/assets/testimonials/priya-nair.jpg',
    categoryLabel: 'Web & Apps',
    featureUsed: 'Quote-Lock Evidence Spans',
    metricLabel: 'Scope disputes',
    metricValue: '0 in 18 projects',
    beforeSummary:
      'Digging back through old WhatsApp chats mid-sprint to prove whether an admin panel or payment gateway was agreed.',
    afterSummary:
      'Exported a sign-off PDF where every confirmed feature traces directly to the client’s verbatim quote.',
    samplePresetId: 'grocery-app',
    row: 2,
  },
  {
    id: 'lucas-ferreira',
    quote:
      'Masks personal numbers locally from chat screenshots and builds a clean checklist.',
    author: 'Lucas Ferreira',
    initials: 'LF',
    role: 'App Engineer',
    company: 'Ferreira Mobile',
    avatar: '/assets/testimonials/lucas-ferreira.jpg',
    categoryLabel: 'Web & Apps',
    featureUsed: 'Local PII Masking & Screenshot OCR',
    metricLabel: 'Quote prep',
    metricValue: '90 mins → 8 mins',
    beforeSummary:
      'Copying text out of screenshots by hand and scrubbing phone numbers and emails before sharing briefs with collaborators.',
    afterSummary:
      'Dropped three chat screenshots into the intake box, kept client PII masked locally, and shipped an accurate app estimate.',
    samplePresetId: 'grocery-app',
    row: 2,
  },
  {
    id: 'hannah-lind',
    quote:
      'We hand designers a signed scope PDF before a single wireframe starts.',
    author: 'Hannah Lind',
    initials: 'HL',
    role: 'Operations Director',
    company: 'Nordik Creative',
    avatar: '/assets/testimonials/hannah-lind.jpg',
    categoryLabel: 'Agencies',
    featureUsed: 'Multi-Project Workspace & Scope PDF',
    metricLabel: 'Kickoff delays',
    metricValue: '-65% across 12 clients',
    beforeSummary:
      'Inconsistent discovery notes spread across Notion pages, Slack threads, and personal inboxes for every new retainer.',
    afterSummary:
      'Standardized discovery across web, branding, and custom checklists with repeatable templates saved per client.',
    samplePresetId: 'streetwear-logo',
    row: 2,
  },
];
