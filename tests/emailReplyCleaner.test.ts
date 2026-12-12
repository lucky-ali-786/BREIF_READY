import { describe, expect, it } from 'vitest';
import {
  cleanEmailReply,
  stripHtmlToPlainText,
} from '../lib/emailReplyCleaner';

describe('Email reply cleaner', () => {
  it('strips Gmail On ... wrote: quoted thread and signatures', () => {
    const raw = [
      '1a 2b',
      'Budget is Rs 30,000.',
      '',
      'Sent from my iPhone',
      '',
      'On Tue, Dec 10, 2026 at 10:12 AM BriefReady <studio@example.com> wrote:',
      '> 1. How many pages? a) 1-3 pages b) 4-6 pages',
      '> 2. Target budget?',
    ].join('\n');

    const cleaned = cleanEmailReply({ text: raw });
    expect(cleaned).toBe('1a 2b\nBudget is Rs 30,000.');
  });

  it('strips Outlook dividers and From/Sent/Subject blocks', () => {
    const raw = [
      '4 pages and 2 revision rounds works.',
      '________________________________',
      'From: Studio <studio@example.com>',
      'Sent: Tuesday, December 10, 2026 9:00 AM',
      'To: Client <client@example.com>',
      'Subject: Re: Quick clarifications [BR-4821]',
      'Old questions here...',
    ].join('\n');

    expect(cleanEmailReply({ text: raw })).toBe(
      '4 pages and 2 revision rounds works.'
    );
  });

  it('strips HTML tags, script/style tags, and gmail_quote blocks safely', () => {
    const html = `
      <div><p>Yes, <strong>1b</strong> and <em>2a</em> please.</p></div>
      <script>alert('xss')</script>
      <div class="gmail_quote"><div>On Mon wrote:</div><blockquote>Old question</blockquote></div>
    `;
    const plain = stripHtmlToPlainText(html);
    expect(plain).not.toContain('alert');
    expect(plain).not.toContain('Old question');
    expect(cleanEmailReply({ html })).toContain('Yes, 1b and 2a please.');
  });
});
