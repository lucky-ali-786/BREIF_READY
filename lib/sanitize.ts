'use client';

import DOMPurify from 'dompurify';

export function sanitizePastedPlainText(rawInput: string): string {
  if (!rawInput) return '';

  const withBreaks = rawInput
    .replace(/<\/(?:p|div|tr|li|h[1-6]|br\s*\/?)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/t[dh]>/gi, '  ');

  if (typeof window !== 'undefined' && DOMPurify && typeof DOMPurify.sanitize === 'function') {
    const cleaned = DOMPurify.sanitize(withBreaks, {
      ALLOWED_TAGS: [],
      ALLOWED_ATTR: [],
      KEEP_CONTENT: true,
    });
    return decodeBasicEntities(cleaned).replace(/\n{3,}/g, '\n\n').trim();
  }

  return decodeBasicEntities(withBreaks.replace(/<[^>]*>/g, ''))
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function sanitizeSafeHtml(html: string): string {
  if (typeof window !== 'undefined' && DOMPurify && typeof DOMPurify.sanitize === 'function') {
    return DOMPurify.sanitize(html, {
      ALLOWED_TAGS: ['mark', 'span', 'strong', 'em', 'code'],
      ALLOWED_ATTR: ['class', 'data-item-id'],
    });
  }
  return html.replace(/<[^>]*>/g, '');
}

function decodeBasicEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}
