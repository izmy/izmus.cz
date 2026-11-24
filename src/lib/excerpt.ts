import { nonBreakingSpaces } from './typography.ts';

function plainText(markdown: string): string {
  return markdown.replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\((?:<[^>]*>|[^)])*\)/g, '$1')
    .replace(/<[^>]*>/g, '')
    .replace(/\\([\\`*_{}\[\]()#+.!>\-])/g, '$1')
    .replace(/[*_`#]/g, '').replace(/\s+/g, ' ').trim();
}

export function excerpt(body: string = '', maxLength: number = Infinity): string {
  // Remove complete media components before splitting paragraphs. Blank lines
  // inside a multiline <Image /> must not turn its attributes into prose.
  const prose = body
    .replace(/<Image\b(?:[^"'<>]|"[^"]*"|'[^']*')*(?<!\/)>[\s\S]*?<\/Image\s*>/g, '')
    .replace(/<[A-Z][\w.]*\b(?:[^"'<>]|"[^"]*"|'[^']*')*\/>/g, '')
    .replace(/!\[[^\]]*\]\((?:<[^>]*>|[^)])*\)/g, '');
  const paragraph = prose.trim().split(/\r?\n\s*\r?\n/)
    .find((block) => !/^(?:#|<|import\s|export\s)/.test(block.trim()) && plainText(block));
  const text = plainText(paragraph || '');
  return nonBreakingSpaces(text.length <= maxLength ? text : `${text.slice(0, maxLength).replace(/\s+\S*$/, '').trimEnd()}…`);
}
