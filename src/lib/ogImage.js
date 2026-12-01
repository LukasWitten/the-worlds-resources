/**
 * Link preview images (og:image, 1200 × 630 PNG) for the entity pages
 * (SEO plan 6.3, E9): the page's static vector map as background, the title
 * on a dark band and the site name. Rendered at build time with resvg (no
 * browser, works in the Vercel build) and the Inter font in src/assets/fonts
 * (SIL Open Font License).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import { SITE } from './site.js';
import { MAP_SIZE } from './staticMap.js';

export const OG_SIZE = { w: 1200, h: 630 };
const FONT_DIR = join(process.cwd(), 'src/assets/fonts');
const FONTS = ['Inter-Regular.ttf', 'Inter-Bold.ttf'].map(f => join(FONT_DIR, f));

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Split a title into at most `maxLines` lines of about `width` characters; the last one ends in "…" if cut. */
export function wrap(text, width, maxLines) {
  const words = text.split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    if (line && (line + ' ' + word).length > width) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  kept[maxLines - 1] = kept[maxLines - 1].replace(/[\s,;:–-]*\S*$/, '') + '…';
  return kept;
}

/** The SVG of the preview: map (cropped to fill), title band, site name, optional kicker (e.g. "Country"). */
export function ogSvg({ title, kicker, mapSvg }) {
  const { w, h } = OG_SIZE;
  const lines = wrap(title, 34, 2);
  const size = lines.length > 1 ? 54 : 60;
  const mapBody = mapSvg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  const top = 34;
  const band = 70 + lines.length * (size * 1.15);
  // The whole map fits below the title (it may reach a little under the fading band), centred;
  // the space beside it has the map's own background colour.
  const mapTop = Math.round(band - 30);
  const scale = (h - mapTop) / MAP_SIZE.h;
  const mapLeft = Math.round((w - MAP_SIZE.w * scale) / 2);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <rect width="${w}" height="${h}" fill="#0f172a"/>
  <g transform="translate(${mapLeft} ${mapTop}) scale(${scale})">${mapBody}</g>
  <defs><linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#0b0f19" stop-opacity="0.97"/><stop offset="0.75" stop-color="#0b0f19" stop-opacity="0.9"/><stop offset="1" stop-color="#0b0f19" stop-opacity="0"/>
  </linearGradient></defs>
  <rect width="${w}" height="${band + 40}" fill="url(#fade)"/>
  ${kicker ? `<text x="56" y="${top + 26}" font-family="Inter" font-weight="700" font-size="22" letter-spacing="2" fill="#a5b4fc">${esc(kicker.toUpperCase())}</text>` : ''}
  ${lines.map((l, i) => `<text x="56" y="${top + 26 + 20 + size * (i + 1) * 1.1}" font-family="Inter" font-weight="700" font-size="${size}" fill="#f8fafc">${esc(l)}</text>`).join('\n  ')}
  <rect x="40" y="${h - 76}" width="${esc(SITE.name).length * 13 + 40}" height="48" rx="24" fill="#0b0f19" fill-opacity="0.85" stroke="#334155"/>
  <text x="60" y="${h - 45}" font-family="Inter" font-weight="700" font-size="22" fill="#e2e8f0">${esc(SITE.name)}</text>
</svg>`;
}

/** PNG bytes of a preview image. */
export function ogPng(options) {
  const resvg = new Resvg(ogSvg(options), {
    font: { fontFiles: FONTS, loadSystemFonts: false, defaultFontFamily: 'Inter' },
    fitTo: { mode: 'width', value: OG_SIZE.w }
  });
  return resvg.render().asPng();
}

/** Preview image of a page; lang 'de' gives the German image (/og/de/…) of the country, resource and route pages. */
export const ogPath = (kind, slug, lang = 'en') => (lang === 'de' ? `/og/de/${kind}/${slug}.png` : `/og/${kind}/${slug}.png`);
