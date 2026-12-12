import { z } from 'zod';
import decisionMapsRaw from '../data/decisionMaps.json';
import {
  CustomTemplateSchema,
  DecisionSpecSchema,
  type BuiltinProjectType,
  type CustomTemplate,
  type DecisionMapConfig,
  type DecisionSpec,
} from './types';

const CUSTOM_TEMPLATES_STORAGE_KEY = 'briefready_custom_templates_v1';

const BUILTIN_MAPS = decisionMapsRaw as Record<
  BuiltinProjectType,
  DecisionMapConfig
>;

export function isBuiltinProjectType(
  projectType: string
): projectType is BuiltinProjectType {
  return (
    projectType === 'website' ||
    projectType === 'logo' ||
    projectType === 'app'
  );
}

export function slugifyDecisionKey(input: string): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return cleaned.length >= 2 ? cleaned : `item_${cleaned || 'custom'}`;
}

export function slugifyTemplateId(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `custom:${base || 'template'}-${suffix}`;
}

export interface CustomTemplateStarter {
  presetId: string;
  name: string;
  description: string;
  keywords: string[];
  decisions: DecisionSpec[];
}

export const CUSTOM_TEMPLATE_STARTERS: CustomTemplateStarter[] = [
  {
    presetId: 'video_editing',
    name: 'Video Editing',
    description: 'Short-form reels, YouTube edits, motion graphics, and delivery specs.',
    keywords: [
      'video',
      'reel',
      'reels',
      'youtube',
      'edit',
      'editing',
      'footage',
      'subtitles',
      'captions',
      'shorts',
    ],
    decisions: [
      {
        key: 'video_format_aspect',
        title: 'Video format & aspect ratio',
        category: 'Deliverables',
        urgency: 'blocks_quote',
        description: 'Vertical 9:16 reels/shorts, horizontal 16:9 YouTube, or both.',
        defaultQuestion:
          'What video format do you need? a) Vertical 9:16 (Reels/Shorts), b) Horizontal 16:9 (YouTube), or c) Both versions?',
      },
      {
        key: 'video_count_length',
        title: 'Number of videos & runtime',
        category: 'Scope',
        urgency: 'blocks_quote',
        description: 'Total video count and target finished length per video.',
        defaultQuestion:
          'How many videos and what target runtime? a) 1–4 short clips (under 60s), b) 5–10 short clips, or c) Long-form video (5–15 min)?',
      },
      {
        key: 'raw_footage_status',
        title: 'Raw footage & source assets',
        category: 'Responsibilities',
        urgency: 'blocks_start',
        description: 'Whether raw clips, voiceover, and brand assets are ready to share.',
        defaultQuestion:
          'Is the raw footage ready? a) Yes, ready to share via Drive/Link now, b) Still shooting this week, or c) Need stock footage sourced?',
      },
      {
        key: 'captions_motion',
        title: 'Captions, B-roll & motion graphics',
        category: 'Design',
        urgency: 'blocks_quote',
        description: 'Editing complexity including animated subtitles, sound design, and graphics.',
        defaultQuestion:
          'What editing style fits best? a) Clean cuts + basic captions, b) Dynamic captions + B-roll + SFX, or c) Heavy motion graphics?',
      },
      {
        key: 'music_licensing',
        title: 'Music & audio licensing',
        category: 'Technical',
        urgency: 'blocks_start',
        description: 'Royalty-free music library vs client-supplied tracks.',
        defaultQuestion:
          'How should we handle music? a) Use royalty-free stock tracks, b) Client will supply tracks, or c) Trending platform audio only?',
      },
      {
        key: 'deadline',
        title: 'Delivery deadline',
        category: 'Timeline',
        urgency: 'blocks_quote',
        description: 'Target date for first cut and final rendered exports.',
        defaultQuestion:
          'When do you need the final videos? a) Fixed launch date (please share date), b) Within 5–7 days, or c) Flexible timeline?',
      },
      {
        key: 'budget',
        title: 'Budget range',
        category: 'Commercial',
        urgency: 'blocks_quote',
        description: 'Budget per video or monthly retainer range.',
        defaultQuestion:
          'What budget range are you planning? a) Per-video fixed rate, b) Monthly package, or c) Please share your target budget?',
      },
      {
        key: 'revision_rounds',
        title: 'Revision rounds & file formats',
        category: 'Process',
        urgency: 'can_wait',
        description: 'Number of included edit revisions and whether project files are required.',
        defaultQuestion:
          'For handoff, do you prefer a) 2 revision rounds + MP4 exports only, or b) Extra revisions + source project files?',
      },
    ],
  },
  {
    presetId: 'ecommerce_store',
    name: 'E-commerce Store',
    description: 'Online storefront, product catalog, checkout payments, shipping, and inventory.',
    keywords: [
      'ecommerce',
      'e-commerce',
      'shopify',
      'woocommerce',
      'store',
      'catalog',
      'checkout',
      'cart',
      'products',
      'sku',
    ],
    decisions: [
      {
        key: 'store_platform',
        title: 'Storefront platform',
        category: 'Technical',
        urgency: 'blocks_quote',
        description: 'Shopify, WooCommerce, or custom web storefront.',
        defaultQuestion:
          'Which store platform do you prefer? a) Shopify, b) WooCommerce (WordPress), or c) Custom storefront?',
      },
      {
        key: 'sku_catalog_size',
        title: 'Product count & variants',
        category: 'Scope',
        urgency: 'blocks_quote',
        description: 'Approximate number of products and size/color variants to upload.',
        defaultQuestion:
          'How many products will we launch with? a) Under 25 SKUs, b) 25–100 SKUs, or c) 100+ SKUs via CSV import?',
      },
      {
        key: 'payments_gateway',
        title: 'Payment gateway & COD',
        category: 'Functionality',
        urgency: 'blocks_quote',
        description: 'Razorpay/Stripe/UPI online checkout and Cash on Delivery rules.',
        defaultQuestion:
          'Which payment methods are needed? a) Razorpay/UPI + Cards, b) Stripe international, or c) Online payments + Cash on Delivery?',
      },
      {
        key: 'shipping_zones',
        title: 'Shipping & courier integration',
        category: 'Operations',
        urgency: 'blocks_start',
        description: 'Flat-rate shipping vs Shiprocket/courier label automation and GST invoices.',
        defaultQuestion:
          'How will shipping work? a) Flat-rate domestic shipping, b) Shiprocket/courier API sync, or c) Local pickup/delivery only?',
      },
      {
        key: 'content_owner',
        title: 'Product photos & descriptions',
        category: 'Responsibilities',
        urgency: 'blocks_start',
        description: 'Who supplies product photography, pricing sheet, and copy.',
        defaultQuestion:
          'Who will provide product photos and descriptions? a) Client will share ready folder + sheet, or b) Need copywriting/photo editing included?',
      },
      {
        key: 'look_and_feel',
        title: 'Theme style & references',
        category: 'Design',
        urgency: 'blocks_start',
        description: 'Visual direction and 2–3 reference stores the client likes.',
        defaultQuestion:
          'For store design, do you want a) Clean customized theme (faster), or b) Bespoke custom storefront layout? Please share 1–2 reference stores.',
      },
      {
        key: 'domain_hosting',
        title: 'Domain & store account ownership',
        category: 'Infrastructure',
        urgency: 'blocks_start',
        description: 'Whether domain and Shopify/hosting accounts are already set up.',
        defaultQuestion:
          'Do you already have your domain and store account? a) Yes, ready to connect, or b) Need help registering and setting up?',
      },
      {
        key: 'deadline',
        title: 'Store launch date',
        category: 'Timeline',
        urgency: 'blocks_quote',
        description: 'Target date for store go-live and test orders.',
        defaultQuestion:
          'When do you plan to launch the store? a) Fixed launch date (please share), b) Within 3–4 weeks, or c) Flexible?',
      },
      {
        key: 'budget',
        title: 'Budget range',
        category: 'Commercial',
        urgency: 'blocks_quote',
        description: 'Development budget separate from platform subscription/apps.',
        defaultQuestion:
          'What is your target build budget (excluding Shopify/hosting fees)? a) Starter store budget, b) Mid-range custom store, or c) Share exact range?',
      },
      {
        key: 'revision_rounds',
        title: 'Revision rounds & handover training',
        category: 'Process',
        urgency: 'can_wait',
        description: 'Included design revisions and post-launch order management walkthrough.',
        defaultQuestion:
          'For handover, should we include a) 2 revision rounds + 30-min order training video, or b) Ongoing monthly maintenance?',
      },
    ],
  },
];

export interface CustomTemplateValidationResult {
  valid: boolean;
  errors: string[];
  template?: CustomTemplate;
}

export function validateCustomTemplateDraft(
  draft: {
    id?: string;
    name: string;
    description?: string;
    keywords?: string[];
    decisions: Array<{
      key: string;
      title: string;
      category: string;
      urgency: DecisionSpec['urgency'];
      description: string;
      defaultQuestion: string;
    }>;
  },
  existingTemplates: CustomTemplate[],
  editingId?: string
): CustomTemplateValidationResult {
  const errors: string[] = [];
  const trimmedName = draft.name.trim();

  if (trimmedName.length < 2) {
    errors.push('Template name must be at least 2 characters.');
  } else if (trimmedName.length > 60) {
    errors.push('Template name must be 60 characters or fewer.');
  }

  const builtinNames = ['website', 'logo', 'app', 'auto'];
  if (builtinNames.includes(trimmedName.toLowerCase())) {
    errors.push(`"${trimmedName}" is reserved for a built-in template. Choose a unique name.`);
  }

  const duplicateName = existingTemplates.find(
    (t) =>
      t.id !== editingId &&
      t.name.trim().toLowerCase() === trimmedName.toLowerCase()
  );
  if (duplicateName) {
    errors.push(`A custom template named "${duplicateName.name}" already exists.`);
  }

  if (!Array.isArray(draft.decisions) || draft.decisions.length < 2) {
    errors.push('Add at least 2 checklist items to save a custom template.');
  }

  const seenKeys = new Set<string>();
  const normalizedDecisions: DecisionSpec[] = [];

  (draft.decisions || []).forEach((item, index) => {
    const title = (item.title || '').trim();
    const key = slugifyDecisionKey(item.key?.trim() || title);
    const category = (item.category || '').trim() || 'Scope';
    const description =
      (item.description || '').trim() || `Confirm ${title || key} details before kickoff.`;
    const defaultQuestion =
      (item.defaultQuestion || '').trim() ||
      `Could you confirm ${title || key}? a) Standard option, or b) Custom requirement?`;

    if (!title) {
      errors.push(`Item #${index + 1} needs a title.`);
      return;
    }

    if (seenKeys.has(key)) {
      errors.push(`Duplicate checklist key "${key}" on item #${index + 1}. Each item must have a unique key.`);
      return;
    }
    seenKeys.add(key);

    const parsedSpec = DecisionSpecSchema.safeParse({
      key,
      title,
      category,
      urgency: item.urgency,
      description,
      defaultQuestion,
    });

    if (!parsedSpec.success) {
      errors.push(
        `Item #${index + 1} (${title}): ${parsedSpec.error.issues[0]?.message || 'invalid fields'}`
      );
      return;
    }
    normalizedDecisions.push(parsedSpec.data);
  });

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  const now = new Date().toISOString();
  const existing = editingId
    ? existingTemplates.find((t) => t.id === editingId)
    : undefined;
  const id =
    existing?.id ||
    (draft.id && /^custom:[a-z0-9_-]+$/.test(draft.id)
      ? draft.id
      : slugifyTemplateId(trimmedName));

  const template: CustomTemplate = {
    id,
    name: trimmedName,
    description: (draft.description || '').trim().slice(0, 240),
    keywords: (draft.keywords || [])
      .map((k) => k.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 25),
    decisions: normalizedDecisions,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };

  return { valid: true, errors: [], template };
}

export function customTemplateToDecisionMap(
  template: CustomTemplate
): DecisionMapConfig {
  return {
    label: template.name,
    keywords: template.keywords,
    decisions: template.decisions,
  };
}

export function resolveDecisionMap(
  projectType: string,
  customTemplates: CustomTemplate[] = [],
  overrideMap?: DecisionMapConfig | null
): DecisionMapConfig {
  if (overrideMap && overrideMap.decisions.length > 0) {
    return overrideMap;
  }
  if (isBuiltinProjectType(projectType)) {
    return BUILTIN_MAPS[projectType];
  }
  const found = customTemplates.find((t) => t.id === projectType);
  if (found) {
    return customTemplateToDecisionMap(found);
  }
  return BUILTIN_MAPS.website;
}

const ExportedTemplateJsonSchema = z.object({
  schemaVersion: z.number().int().optional(),
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(240).optional().default(''),
  keywords: z.array(z.string().trim().min(1).max(60)).max(25).optional().default([]),
  decisions: z.array(DecisionSpecSchema).min(2).max(20),
});

export function exportCustomTemplateJson(template: CustomTemplate): string {
  return JSON.stringify(
    {
      schemaVersion: 1,
      name: template.name,
      description: template.description,
      keywords: template.keywords,
      decisions: template.decisions,
    },
    null,
    2
  );
}

export function importCustomTemplateJson(
  rawJson: string,
  existingTemplates: CustomTemplate[]
): CustomTemplateValidationResult {
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawJson);
  } catch {
    return {
      valid: false,
      errors: ['Invalid JSON file. Check formatting and try again.'],
    };
  }

  const parsed = ExportedTemplateJsonSchema.safeParse(parsedJson);
  if (!parsed.success) {
    return {
      valid: false,
      errors: parsed.error.issues.map(
        (issue) => `${issue.path.join('.') || 'Template'}: ${issue.message}`
      ),
    };
  }

  return validateCustomTemplateDraft(
    {
      name: parsed.data.name,
      description: parsed.data.description,
      keywords: parsed.data.keywords,
      decisions: parsed.data.decisions,
    },
    existingTemplates
  );
}

export function loadCustomTemplatesFromStorage(): CustomTemplate[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_TEMPLATES_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid: CustomTemplate[] = [];
    for (const entry of parsed) {
      const check = CustomTemplateSchema.safeParse(entry);
      if (check.success) {
        valid.push(check.data);
      }
    }
    return valid;
  } catch {
    return [];
  }
}

export function saveCustomTemplatesToStorage(templates: CustomTemplate[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      CUSTOM_TEMPLATES_STORAGE_KEY,
      JSON.stringify(templates)
    );
  } catch {
  }
}

export function buildTemplateFromStarter(
  starter: CustomTemplateStarter,
  existingTemplates: CustomTemplate[]
): CustomTemplate {
  let candidateName = starter.name;
  let counter = 2;
  while (
    existingTemplates.some(
      (t) => t.name.trim().toLowerCase() === candidateName.toLowerCase()
    )
  ) {
    candidateName = `${starter.name} ${counter}`;
    counter += 1;
  }
  const now = new Date().toISOString();
  return {
    id: slugifyTemplateId(candidateName),
    name: candidateName,
    description: starter.description,
    keywords: [...starter.keywords],
    decisions: starter.decisions.map((d) => ({ ...d })),
    createdAt: now,
    updatedAt: now,
  };
}
