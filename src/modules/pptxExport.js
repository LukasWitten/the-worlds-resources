/**
 * PowerPoint export of a story (stage C2.6, vision assessment 1.3, F8): one
 * slide per step with the map as an image (drawn by storyExport.js, without
 * text) and title, text and sources as editable text; the sources with their
 * links in the speaker notes. A title slide first, a source list last.
 *
 * pptxgenjs (MIT) is loaded only when someone exports.
 */

import { renderSteps, creditsOf, slug } from './storyExport.js';

const W = 13.333; // LAYOUT_WIDE, inches (16:9)
const H = 7.5;
const C = { bg: '0B1120', panel: '0B1120', title: 'F8FAFC', text: 'CBD5E1', muted: '94A3B8', accent: 'FBBF24' };
const FONT = 'Calibri';
const SITE = 'theworldsresources.org';

const blobToDataUrl = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = reject;
  reader.readAsDataURL(blob);
});

/** Source lines of a step: "Publisher: Title – URL". */
function sourceLines(scene, step) {
  return (step.sourceIds || []).map(id => scene.sources.get(id)).filter(Boolean)
    .map(s => `${s.publisher ? `${s.publisher}: ` : ''}${s.title || ''}${s.url ? ` – ${s.url}` : ''}`);
}

/**
 * scene: a story scene (storyScene.js); returns { blob, filename } of a .pptx.
 * onProgress(n, total) while the map images are drawn.
 */
export async function exportPptx(scene, { onProgress } = {}) {
  const { default: PptxGenJS } = await import('pptxgenjs');
  const steps = scene.story.steps;
  const title = scene.meta?.title || 'Story';
  const credits = creditsOf(scene);
  const images = await renderSteps(scene, { steps: steps.map((_, i) => i), format: '16x9', onProgress, bare: true });

  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE';
  pptx.title = title;
  pptx.company = "The World's Resources";
  if (scene.meta?.author) pptx.author = scene.meta.author;

  const footer = (slide) => {
    slide.addText(SITE, { x: 0.45, y: H - 0.45, w: 4, h: 0.3, fontFace: FONT, fontSize: 11, bold: true, color: C.title });
    slide.addText(`${credits} · Map: Natural Earth · CC BY 4.0`, { x: W - 7.45, y: H - 0.45, w: 7, h: 0.3, fontFace: FONT, fontSize: 9, color: C.muted, align: 'right' });
  };

  // Title slide
  const first = pptx.addSlide();
  first.background = { color: C.bg };
  first.addText(title, { x: 0.8, y: 2.3, w: W - 1.6, h: 1.4, fontFace: FONT, fontSize: 40, bold: true, color: C.title });
  if (scene.meta?.subtitle) first.addText(scene.meta.subtitle, { x: 0.8, y: 3.7, w: W - 1.6, h: 0.8, fontFace: FONT, fontSize: 20, color: C.text });
  const note = scene.meta?.example ? 'Example data: not a statement about any real company or supply chain.' : (scene.meta?.disclaimer || '');
  if (note) first.addText(note, { x: 0.8, y: 4.6, w: W - 1.6, h: 0.8, fontFace: FONT, fontSize: 13, color: C.accent });
  footer(first);

  // One slide per step: the map as an image, title, text and sources as editable text
  for (const { index, blob } of images) {
    const step = steps[index];
    const slide = pptx.addSlide();
    slide.background = { color: C.bg };
    slide.addImage({ data: await blobToDataUrl(blob), x: 0, y: 0, w: W, h: H });
    slide.addShape(pptx.ShapeType.roundRect, { x: 0.35, y: 0.45, w: 4.6, h: 4.9, fill: { color: C.panel, transparency: 12 }, line: { color: C.panel, transparency: 100 }, rectRadius: 0.15 });
    slide.addText(`${title.toUpperCase()} · ${index + 1} / ${steps.length}`, { x: 0.55, y: 0.6, w: 4.2, h: 0.3, fontFace: FONT, fontSize: 10, bold: true, color: C.accent });
    slide.addText(step.title || '', { x: 0.55, y: 0.95, w: 4.2, h: 1.2, fontFace: FONT, fontSize: 24, bold: true, color: C.title, valign: 'top', fit: 'shrink' });
    slide.addText(step.text || '', { x: 0.55, y: 2.2, w: 4.2, h: 2.5, fontFace: FONT, fontSize: 14, color: C.text, valign: 'top', fit: 'shrink' });
    const lines = sourceLines(scene, step);
    if (lines.length) {
      const pubs = (step.sourceIds || []).map(id => scene.sources.get(id)).filter(Boolean).map(s => s.publisher || s.title);
      slide.addText(`Sources: ${pubs.join('; ')}`, { x: 0.55, y: 4.75, w: 4.2, h: 0.5, fontFace: FONT, fontSize: 9, color: C.muted, valign: 'top', fit: 'shrink' });
    }
    slide.addNotes([step.text || '', lines.length ? `Sources:\n${lines.join('\n')}` : ''].filter(Boolean).join('\n\n'));
    footer(slide);
  }

  // Sources
  const all = [...scene.sources.values()];
  if (all.length) {
    const slide = pptx.addSlide();
    slide.background = { color: C.bg };
    slide.addText('Sources', { x: 0.8, y: 0.5, w: W - 1.6, h: 0.8, fontFace: FONT, fontSize: 28, bold: true, color: C.title });
    slide.addText(all.map(s => ({
      text: `${s.publisher ? `${s.publisher}: ` : ''}${s.title || s.url}${s.accessed ? ` (accessed ${s.accessed})` : ''}`,
      options: { bullet: true, breakLine: true, ...(s.url ? { hyperlink: { url: s.url } } : {}) }
    })), { x: 0.8, y: 1.4, w: W - 1.6, h: H - 2.2, fontFace: FONT, fontSize: 12, color: C.text, valign: 'top', fit: 'shrink' });
    footer(slide);
  }

  const blob = await pptx.write({ outputType: 'blob' });
  return { blob, filename: `${slug(title)}.pptx` };
}
