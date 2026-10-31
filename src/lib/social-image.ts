import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { create, type Font } from 'fontkitten';
import sharp from 'sharp';

interface SocialPost {
  slug: string;
  title: string;
}

// Increment when changing the template so social crawlers receive a fresh image URL.
const templateVersion = 2;
export function articleSocialImagePath(post: SocialPost): string {
  const hash = createHash('sha256').update(JSON.stringify([
    templateVersion, post.title,
  ])).digest('hex').slice(0, 12);
  return `/og/${post.slug}-${hash}.jpg`;
}

const require = createRequire(import.meta.url);
async function loadFont(path: string): Promise<Font> {
  const font = create(await readFile(require.resolve(path)));
  if (font.isCollection) throw new Error(`Expected a single font: ${path}`);
  return font;
}
let fontsPromise: Promise<{ text: Font[]; logo: Font }> | undefined;
function fonts() {
  return fontsPromise ??= Promise.all([
    loadFont('@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff'),
    loadFont('@fontsource/space-grotesk/files/space-grotesk-latin-ext-700-normal.woff'),
    loadFont('@fontsource/orbitron/files/orbitron-latin-900-normal.woff'),
  ]).then(([latin, extended, logo]) => ({ text: [latin, extended], logo }));
}

function glyph(char: string, typefaces: Font[]) {
  const code = char.codePointAt(0)!;
  const font = typefaces.find((font) => font.hasGlyphForCodePoint(code));
  // Unknown symbols must not prevent an otherwise valid article from building.
  return (font ?? typefaces[0]).glyphForCodePoint(font ? code : 0x3f);
}
function measure(text: string, typefaces: Font[]): number {
  return Array.from(text).reduce((width, char) => width + glyph(char, typefaces).advanceWidth, 0);
}

export interface TitleLayout { lines: string[]; size: number; lineHeight: number; }
export async function layoutSocialTitle(title: string): Promise<TitleLayout> {
  const { text } = await fonts();
  const words = title.normalize('NFC').trim().split(/\s+/);
  // Keep Czech single-letter words with the following word where possible.
  const units = words.reduce<string[]>((units, word) => {
    const last = units.at(-1);
    if (last && /(?:^|\s)[aAiIkKoOsSuUvVzZ]$/.test(last)) units[units.length - 1] += ` ${word}`;
    else units.push(word);
    return units;
  }, []);
  for (let size = 48; size >= 16; size -= 2) {
    const maxWidth = 1008 * text[0].unitsPerEm / size;
    const lines: string[] = [];
    let line = '';
    for (const unit of units) {
      if (measure(unit, text) > maxWidth) {
        if (line) { lines.push(line); line = ''; }
        for (const char of unit) {
          if (line && measure(line + char, text) > maxWidth) { lines.push(line); line = ''; }
          line += char;
        }
      } else if (line && measure(`${line} ${unit}`, text) > maxWidth) {
        lines.push(line); line = unit;
      } else line += `${line ? ' ' : ''}${unit}`;
    }
    if (line) lines.push(line);
    const lineHeight = size * 1.18;
    if (lines.length * lineHeight <= 164) return { lines, size, lineHeight };
  }
  throw new Error('Article title is too long for the social preview.');
}

function escapeXml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function outlines(text: string, typefaces: Font[]): string {
  let x = 0;
  return Array.from(text.normalize('NFC')).map((char) => {
    const shape = glyph(char, typefaces);
    const path = `<path transform="translate(${x})" d="${shape.path.toSVG()}"/>`;
    x += shape.advanceWidth;
    return path;
  }).join('');
}

export async function renderArticleSocialImage(post: SocialPost): Promise<Buffer> {
  const [{ text, logo }, layout] = await Promise.all([fonts(), layoutSocialTitle(post.title)]);
  const scale = layout.size / text[0].unitsPerEm;
  const textHeight = layout.lines.length * layout.lineHeight;
  const top = 366 + (164 - textHeight) / 2;
  const title = layout.lines.map((line, index) => `<g transform="translate(${600 - measure(line, text) * scale / 2} ${top + layout.size + index * layout.lineHeight}) scale(${scale} ${-scale})">${outlines(line, text)}</g>`).join('');
  const byline = 'OSOBNÍ PROSTOR JAROSLAVA HRÁCHA';
  const bylineScale = 22 / text[0].unitsPerEm;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
    <title>${escapeXml(post.title)} — izmus.cz</title>
    <rect width="1200" height="630" fill="#0d0914"/>
    <path d="M64 112V64h48M1088 64h48v48M64 518v48h48M1088 566h48v-48" fill="none" stroke="#d7ff35" stroke-width="3"/>
    <g fill="#a39eac" transform="translate(${600 - measure(byline, text) * bylineScale / 2} 119) scale(${bylineScale} ${-bylineScale})">${outlines(byline, text)}</g>
    <g fill="#d7ff35" transform="translate(96 270) scale(${1008 / measure('IZMUS.CZ', [logo])} ${-112 / logo.capHeight})">${outlines('IZMUS.CZ', [logo])}</g>
    <path d="M96 336h400l16-16h34M654 320h34l16 16h400" fill="none" stroke="#62526f" stroke-width="2"/>
    <g transform="translate(575 303) scale(2.1)" stroke="#d7ff35" fill="none" stroke-width="1.2"><path d="M6 6h12v12H6zM9 9h6v6H9zM9 2v4m6-4v4M9 18v4m6-4v4M2 9h4m-4 6h4m12-6h4m-4 6h4"/></g>
    <g fill="#f0ede8">${title}</g>
  </svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 90, chromaSubsampling: '4:4:4' }).toBuffer();
}
