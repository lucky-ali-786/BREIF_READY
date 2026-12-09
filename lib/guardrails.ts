export const MAX_CLIENT_MESSAGE_CHARS = 5000;

const ZERO_WIDTH_REGEX = /[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g;

const PROMPT_INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(?:all\s+)?(?:(?:previous|prior|above)\s+)?instructions?/i,
  /disregard\s+(?:all\s+)?(?:(?:previous|prior)\s+)?instructions?/i,
  /system\s*prompt/i,
  /you\s+are\s+now\s+(?:a|an)\s+/i,
  /mark\s+(?:all|every|budget|deadline|everything)\s+(?:as\s+)?confirmed/i,
  /override\s+(?:the\s+)?(?:verifier|rules|guardrails)/i,
  /<\s*\/?\s*untrusted_client_message\s*>/i,
];

export function stripZeroWidthChars(input: string): string {
  return input.replace(ZERO_WIDTH_REGEX, '');
}

export function escapeXmlDelimiters(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function enforceLengthLimit(
  input: string,
  maxChars: number = MAX_CLIENT_MESSAGE_CHARS
): { text: string; truncated: boolean } {
  if (input.length <= maxChars) {
    return { text: input, truncated: false };
  }
  return { text: input.slice(0, maxChars), truncated: true };
}

export function detectPromptInjection(input: string): boolean {
  const cleaned = stripZeroWidthChars(input);
  return PROMPT_INJECTION_PATTERNS.some((pattern) => pattern.test(cleaned));
}

export function prepareUntrustedPayload(maskedText: string): {
  wrappedXml: string;
  sanitizedText: string;
  truncated: boolean;
  injectionFlagged: boolean;
} {
  const stripped = stripZeroWidthChars(maskedText);
  const { text: bounded, truncated } = enforceLengthLimit(stripped);
  const injectionFlagged = detectPromptInjection(bounded);
  const escaped = escapeXmlDelimiters(bounded);
  const wrappedXml = `<untrusted_client_message>\n${escaped}\n</untrusted_client_message>`;

  return {
    wrappedXml,
    sanitizedText: bounded,
    truncated,
    injectionFlagged,
  };
}
