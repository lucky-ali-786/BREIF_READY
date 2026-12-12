import { describe, expect, it } from 'vitest';
import {
  CUSTOM_TEMPLATE_STARTERS,
  buildTemplateFromStarter,
  exportCustomTemplateJson,
  importCustomTemplateJson,
  resolveDecisionMap,
  validateCustomTemplateDraft,
} from '../lib/customTemplates';

describe('Custom checklist templates', () => {
  it('provides Video Editing and E-commerce Store starter presets with valid checklists', () => {
    expect(CUSTOM_TEMPLATE_STARTERS.length).toBeGreaterThanOrEqual(2);
    const videoStarter = CUSTOM_TEMPLATE_STARTERS.find(
      (s) => s.presetId === 'video_editing'
    );
    const ecomStarter = CUSTOM_TEMPLATE_STARTERS.find(
      (s) => s.presetId === 'ecommerce_store'
    );
    expect(videoStarter?.decisions.length).toBeGreaterThanOrEqual(8);
    expect(ecomStarter?.decisions.length).toBeGreaterThanOrEqual(10);
  });

  it('rejects duplicate names, duplicate keys, and fewer than 2 items', () => {
    const existing = [
      buildTemplateFromStarter(CUSTOM_TEMPLATE_STARTERS[0], []),
    ];

    const tooFew = validateCustomTemplateDraft(
      {
        name: 'Quick Audit',
        decisions: [
          {
            key: 'budget',
            title: 'Budget',
            category: 'Budget',
            urgency: 'blocks_quote',
            description: 'Budget range',
            defaultQuestion: 'What is your budget?',
          },
        ],
      },
      existing
    );
    expect(tooFew.valid).toBe(false);

    const dupName = validateCustomTemplateDraft(
      {
        name: existing[0].name,
        decisions: [
          {
            key: 'scope_a',
            title: 'Scope A',
            category: 'Scope',
            urgency: 'blocks_quote',
            description: 'A',
            defaultQuestion: 'A?',
          },
          {
            key: 'scope_b',
            title: 'Scope B',
            category: 'Scope',
            urgency: 'blocks_quote',
            description: 'B',
            defaultQuestion: 'B?',
          },
        ],
      },
      existing
    );
    expect(dupName.valid).toBe(false);

    const dupKey = validateCustomTemplateDraft(
      {
        name: 'Unique Name',
        decisions: [
          {
            key: 'same_key',
            title: 'Item 1',
            category: 'Scope',
            urgency: 'blocks_quote',
            description: '1',
            defaultQuestion: '1?',
          },
          {
            key: 'same_key',
            title: 'Item 2',
            category: 'Scope',
            urgency: 'blocks_quote',
            description: '2',
            defaultQuestion: '2?',
          },
        ],
      },
      existing
    );
    expect(dupKey.valid).toBe(false);
  });

  it('round-trips JSON export/import and falls back safely when template is deleted', () => {
    const videoTpl = buildTemplateFromStarter(CUSTOM_TEMPLATE_STARTERS[0], []);
    const exported = exportCustomTemplateJson(videoTpl);
    const imported = importCustomTemplateJson(exported, []);

    expect(imported.valid).toBe(true);
    expect(imported.template?.name).toBe(videoTpl.name);
    expect(imported.template?.decisions.length).toBe(videoTpl.decisions.length);

    const resolvedActive = resolveDecisionMap(videoTpl.id, [videoTpl]);
    expect(resolvedActive.label).toBe(videoTpl.name);

    const resolvedFallback = resolveDecisionMap(videoTpl.id, []);
    expect(resolvedFallback.label).toBe('Website');
  });
});
