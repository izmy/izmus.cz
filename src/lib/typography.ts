import type { HastNode, HastPluginDefinition } from 'satteri';

/** Keep Czech short words, dates and quantities together without changing wording. */
export function nonBreakingSpaces(text: string): string {
  return text
    .replace(/(?<![\p{L}\p{N}_/@.\-])([ksvzouai])[ \t\n](?=[^\s\0])/giu, '$1\u00a0')
    .replace(/(?<![\p{L}\p{N}_])(\d+(?:[.,]\d+)?)[ \t\n](?=(?:Kč|EUR|USD|km|cm|mm|m|kg|g|hod\.?|min|h|s|%|°C|°F)(?![\p{L}\p{N}_]))/gu, '$1\u00a0')
    .replace(/(\d{1,2}\.)[ \t\n](?=\d{1,2}\.(?:[ \t\n]|$)|\d{4}\b|(?:ledna|února|března|dubna|května|června|července|srpna|září|října|listopadu|prosince)\b)/gu, '$1\u00a0')
    .replace(/(?<=\d) (?=\d{3}(?!\d))/gu, '\u00a0');
}

const blocks = new Set(['p', 'div', 'section', 'article', 'li', 'ul', 'ol', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'figure', 'figcaption', 'td', 'th', 'br', 'hr']);
const literal = new Set(['code', 'pre', 'script', 'style', 'textarea', 'kbd', 'samp']);

/** Work across inline emphasis and links, but never across blocks or code. */
export const czechTypography: HastPluginDefinition = {
  name: 'czech-nonbreaking-spaces',
  after(root, ctx) {
    const pieces: { node?: Extract<HastNode, { type: 'text' }>; value: string }[] = [];
    const boundary = () => pieces.push({ value: '\0' });
    function collect(node: HastNode): void {
      if (node.type === 'text') {
        pieces.push({ node, value: node.value });
        return;
      }
      const tag = node.type === 'element' ? node.tagName :
        node.type === 'mdxJsxFlowElement' || node.type === 'mdxJsxTextElement' ? node.name : '';
      if (tag && literal.has(tag)) { boundary(); return; }
      const block = Boolean(tag && blocks.has(tag)) || node.type === 'mdxJsxFlowElement';
      if (block) boundary();
      if ('children' in node && node.children) node.children.forEach(collect);
      else boundary();
      if (block) boundary();
    }
    collect(root);
    // Replacements keep string lengths stable, so text can be split back safely.
    const formatted = nonBreakingSpaces(pieces.map(({ value }) => value).join(''));
    let offset = 0;
    for (const { node, value } of pieces) {
      const replacement = formatted.slice(offset, offset + value.length);
      if (node && replacement !== value) ctx.replaceNode(node, { type: 'text', value: replacement });
      offset += value.length;
    }
  },
};
