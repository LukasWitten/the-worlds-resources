/**
 * Presentation mode (stage C1): plays a story on the map.
 *
 * A clock t runs through the story; every animation frame asks frameAt() and
 * frameFeatures() what the picture shows at t and hands that to the map. No
 * timer or CSS animation decides what the map shows (W7), so the image export
 * draws the same picture from the same t.
 *
 *  - Paused (the default): a step change plays the step's transition, then the
 *    picture holds. ← → step, Esc closes.
 *  - Playing: the clock runs on through all steps and stops at the end.
 *  - The step is part of the map state and the URL (#map?story=lebkuchen&step=3).
 *
 * Scenes come from loaders (app.js): a curated project file, or the
 * auto-story of the export and import view.
 */

import { frameAt, timeline, stepStart, stepIndexAt, stepDuration, TRANSITION_SHARE } from './story.js';
import { frameFeatures } from './storyScene.js';
import { escapeHtml as e } from './html.js';

/** Image formats (storyExport.js FORMATS; repeated here so the panel doesn't load the exporter). */
const FORMAT_LABELS = { '16x9': 'Slide 16:9', '4x5': 'Post 4:5', '9x16': 'Story 9:16' };

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const T = {
  en: {
    story: 'Story', of: 'of', prev: 'Previous step', next: 'Next step', play: 'Play', pause: 'Pause',
    replay: 'Play again', close: 'Close the story', sources: 'Sources', page: 'Read as a page', keys: '← → step through, Esc closes',
    image: 'Save as image', thisStep: 'This step', allSteps: 'All steps (ZIP)', pptx: 'PowerPoint (all steps)', rendering: 'Drawing', failed: 'The image could not be drawn.'
  },
  de: {
    story: 'Geschichte', of: 'von', prev: 'Vorheriger Schritt', next: 'Nächster Schritt', play: 'Abspielen', pause: 'Anhalten',
    replay: 'Noch einmal', close: 'Geschichte schließen', sources: 'Quellen', page: 'Als Seite lesen', keys: '← → blättern, Esc schließt',
    image: 'Als Bild speichern', thisStep: 'Dieser Schritt', allSteps: 'Alle Schritte (ZIP)', pptx: 'PowerPoint (alle Schritte)', rendering: 'Zeichne', failed: 'Das Bild konnte nicht gezeichnet werden.'
  }
};

class StoryPlayer {
  constructor() {
    /** Set by the app. */
    this.map = null;
    /** Called with the 1-based step whenever the step on screen changes. */
    this.onStepChange = null;
    /** Called when the visitor closes the story. */
    this.onClose = null;
    /** Element the panel goes into (default: the map page's map area). */
    this.host = null;
    this.loaders = [];
    this.scene = null;
    this.storyId = null;
    this.t = 0;
    this.hold = 0;
    this.playing = false;
    this.frame = null;
    this.raf = null;
    this.shownStep = -1;
    this.onKey = this.onKey.bind(this);
  }

  /** Is a story open? */
  get isOpen() {
    return Boolean(this.scene);
  }

  /** A loader turns a story id into a scene (or null if it doesn't know the id). */
  addLoader(fn) {
    this.loaders.push(fn);
  }

  /** Find the scene of a story id; null if no loader knows it. */
  async resolve(storyId) {
    for (const load of this.loaders) {
      const scene = await load(storyId);
      if (scene) return scene;
    }
    return null;
  }

  /** Open a story at a step (1-based). Returns false if the story is unknown. */
  async open(storyId, step = 1) {
    if (this.storyId === storyId && this.scene) {
      this.goTo(step - 1);
      return true;
    }
    const token = (this.token = (this.token || 0) + 1);
    const scene = await this.resolve(storyId).catch(err => {
      console.warn('[Story] Could not load', storyId, err);
      return null;
    });
    if (token !== this.token) return false; // another story was opened meanwhile
    if (!scene?.story?.steps?.length) return false;
    this.scene = scene;
    this.storyId = storyId;
    this.lang = T[scene.meta?.language] ? scene.meta.language : 'en';
    this.shownStep = -1;
    this.playing = false;
    this.buildPanel();
    this.map.setStoryMode(true);
    document.addEventListener('keydown', this.onKey);
    // Start at the step itself; its transition comes from the previous step's camera
    this.goTo(step - 1, { instant: true });
    return true;
  }

  close({ notify = true } = {}) {
    if (!this.scene) return;
    cancelAnimationFrame(this.raf);
    this.raf = null;
    this.scene = null;
    this.storyId = null;
    this.playing = false;
    this.panel?.remove();
    this.panel = null;
    this.map.setStoryMode(false);
    document.removeEventListener('keydown', this.onKey);
    if (notify) this.onClose?.();
  }

  get steps() {
    return this.scene?.story.steps || [];
  }

  /** Step at the current time (also right after a step change, before the next frame is drawn). */
  get index() {
    return this.scene ? stepIndexAt(this.scene.story, this.t) : 0;
  }

  /** Time at which step i has finished its transition (where a paused story holds). */
  holdOf(i) {
    const step = this.steps[i];
    return stepStart(this.scene.story, i) + stepDuration(step) * TRANSITION_SHARE;
  }

  /** Go to step i (0-based). instant: no transition (first step of a link, reduced motion). */
  goTo(i, { instant = false } = {}) {
    if (!this.scene) return;
    const index = Math.max(0, Math.min(i, this.steps.length - 1));
    this.hold = this.holdOf(index);
    this.t = instant || reducedMotion() ? this.hold : stepStart(this.scene.story, index);
    this.run();
  }

  next() {
    this.pause();
    if (this.index < this.steps.length - 1) this.goTo(this.index + 1);
  }

  prev() {
    this.pause();
    if (this.index > 0) this.goTo(this.index - 1);
  }

  play() {
    if (!this.scene) return;
    const { total } = timeline(this.scene.story);
    if (this.t >= total - 1) this.goTo(0, { instant: true });
    this.playing = true;
    this.run();
    this.updateControls();
  }

  pause() {
    if (!this.playing) return;
    this.playing = false;
    // Let a running transition finish, then hold
    this.hold = Math.max(this.t, this.holdOf(this.index));
    this.updateControls();
  }

  /** Advance the clock once per animation frame while something moves. */
  run() {
    cancelAnimationFrame(this.raf);
    let last = null;
    const tick = (now) => {
      if (!this.scene) return;
      const dt = last === null ? 0 : Math.min(now - last, 1000);
      last = now;
      const { total } = timeline(this.scene.story);
      if (this.playing) {
        this.t = Math.min(total, this.t + dt);
        if (this.t >= total) this.playing = false;
      } else if (this.t < this.hold) {
        this.t = Math.min(this.hold, this.t + dt);
      }
      this.render();
      const moving = this.playing || this.t < this.hold;
      this.raf = moving ? requestAnimationFrame(tick) : null;
      if (!moving) this.updateControls();
    };
    this.raf = requestAnimationFrame(tick);
  }

  /** Draw the frame at the current time and keep panel and URL in step. */
  render() {
    const frame = frameAt(this.scene.story, this.t);
    this.frame = frame;
    this.map.setStoryFrame(frameFeatures(this.scene, frame));
    this.map.jumpToStoryCamera(frame.camera, this.cameraPadding());
    if (frame.stepIndex !== this.shownStep) {
      this.shownStep = frame.stepIndex;
      this.updatePanel();
      this.onStepChange?.(frame.stepIndex + 1);
    }
    const { total } = timeline(this.scene.story);
    if (this.progressBar) this.progressBar.style.width = `${(100 * this.t) / total}%`;
  }

  /** The part of the map the panel covers: left on wide screens, bottom on narrow ones. */
  cameraPadding() {
    const panel = this.panel;
    const container = this.map.map?.getContainer();
    const base = { top: 56, right: 40, bottom: 32, left: 40 };
    if (!panel || !container) return base;
    if (container.clientWidth >= 900) return { ...base, left: panel.offsetWidth + 56 };
    return { ...base, top: 64, bottom: panel.offsetHeight + 24 };
  }

  buildPanel() {
    this.panel?.remove();
    const t = T[this.lang];
    const panel = document.createElement('section');
    panel.id = 'story-panel';
    panel.setAttribute('aria-label', t.story);
    panel.className = 'story-panel';
    panel.innerHTML = `
      <div class="flex items-center justify-between gap-3 mb-2">
        <p class="text-[11px] uppercase tracking-wider font-semibold text-amber-300 truncate">
          ${e(t.story)} · <span data-story-counter></span>
        </p>
        <button type="button" data-story="close" class="story-btn shrink-0 w-7 h-7" title="${e(t.close)}" aria-label="${e(t.close)}">✕</button>
      </div>
      <p class="text-xs text-slate-400 mb-1 truncate">${e(this.scene.meta?.title || '')}</p>
      <div aria-live="polite">
        <h2 data-story-title class="text-base sm:text-lg font-bold text-white leading-snug mb-1.5"></h2>
        <p data-story-text class="text-sm text-slate-300 leading-relaxed"></p>
      </div>
      <p data-story-sources class="text-[11px] text-slate-500 mt-2"></p>
      <div class="story-progress mt-3" aria-hidden="true"><div data-story-progress></div></div>
      <div class="flex items-center gap-2 mt-3">
        <button type="button" data-story="prev" class="story-btn w-9 h-9" title="${e(t.prev)}" aria-label="${e(t.prev)}">◀</button>
        <button type="button" data-story="play" class="story-btn story-btn-primary h-9 px-4 text-xs font-semibold"></button>
        <button type="button" data-story="next" class="story-btn w-9 h-9" title="${e(t.next)}" aria-label="${e(t.next)}">▶</button>
        <a data-story-page class="ml-auto text-[11px] text-indigo-300 hover:text-indigo-200 underline underline-offset-2 hidden"></a>
      </div>
      <details class="story-export mt-3">
        <summary class="text-[11px] text-slate-300 hover:text-white cursor-pointer select-none">⤓ ${e(t.image)}</summary>
        <div class="mt-2 flex flex-wrap items-center gap-2">
          <label class="sr-only" for="story-export-format">Format</label>
          <select id="story-export-format" data-story-format class="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-[11px] text-white">
            ${Object.entries(FORMAT_LABELS).map(([id, label]) => `<option value="${id}">${e(label)}</option>`).join('')}
          </select>
          <button type="button" data-story="png-step" class="story-btn h-8 px-3 text-[11px]">${e(t.thisStep)}</button>
          <button type="button" data-story="png-all" class="story-btn h-8 px-3 text-[11px]">${e(t.allSteps)}</button>
          <button type="button" data-story="pptx" class="story-btn h-8 px-3 text-[11px]">${e(t.pptx)}</button>
        </div>
        <p data-story-export-status class="text-[10px] text-slate-400 mt-1.5" role="status"></p>
      </details>
      <p class="hidden sm:block text-[10px] text-slate-500 mt-2">${e(t.keys)}</p>`;
    panel.addEventListener('click', (ev) => {
      const action = ev.target.closest('[data-story]')?.dataset.story;
      if (action === 'close') this.close();
      else if (action === 'prev') this.prev();
      else if (action === 'next') this.next();
      else if (action === 'play') (this.playing ? this.pause() : this.play());
      else if (action === 'png-step') this.exportImages([this.index]);
      else if (action === 'png-all') this.exportImages(this.steps.map((_, i) => i));
      else if (action === 'pptx') this.exportImages(null, 'pptx');
    });
    const host = this.host || document.getElementById('map-canvas')?.parentElement || document.body;
    host.appendChild(panel);
    this.panel = panel;
    this.progressBar = panel.querySelector('[data-story-progress]');
  }

  updatePanel() {
    const panel = this.panel;
    if (!panel) return;
    const t = T[this.lang];
    const i = this.index;
    const step = this.steps[i];
    panel.querySelector('[data-story-counter]').textContent = `${i + 1} ${t.of} ${this.steps.length}`;
    panel.querySelector('[data-story-title]').textContent = step.title || '';
    panel.querySelector('[data-story-text]').textContent = step.text || '';
    const sources = (step.sourceIds || []).map(id => this.scene.sources.get(id)).filter(Boolean);
    panel.querySelector('[data-story-sources]').innerHTML = sources.length
      ? `${e(t.sources)}: ${sources.map(s => (s.url
        ? `<a href="${e(s.url)}" target="_blank" rel="noopener noreferrer" class="underline hover:text-slate-300">${e(s.publisher || s.title)}</a>`
        : e(s.publisher || s.title))).join('; ')}`
      : (this.scene.sourceNote ? e(this.scene.sourceNote) : '');
    const page = panel.querySelector('[data-story-page]');
    const href = this.scene.pageHref?.(i + 1);
    page.classList.toggle('hidden', !href);
    if (href) {
      page.href = href;
      page.textContent = `${t.page} →`;
    }
    this.updateControls();
  }

  /** Draw steps as PNG (one step), a ZIP of PNGs (several) or a PowerPoint file (kind 'pptx') and save it. */
  async exportImages(steps, kind = 'png') {
    if (this.exporting || !this.panel) return;
    const t = T[this.lang];
    const status = this.panel.querySelector('[data-story-export-status]');
    const format = this.panel.querySelector('[data-story-format]').value;
    this.exporting = true;
    const buttons = this.panel.querySelectorAll('[data-story^="png"], [data-story="pptx"]');
    buttons.forEach(b => { b.disabled = true; });
    try {
      const { exportStory, saveBlob } = await import('./storyExport.js');
      const onProgress = (n, total) => { status.textContent = `${t.rendering} ${n + 1} / ${total} …`; };
      const file = kind === 'pptx'
        ? await (await import('./pptxExport.js')).exportPptx(this.scene, { onProgress })
        : await exportStory(this.scene, { steps, format, onProgress });
      saveBlob(file);
      status.textContent = file.filename;
    } catch (err) {
      console.warn('[Story] Export failed', err);
      status.textContent = t.failed;
    } finally {
      this.exporting = false;
      buttons.forEach(b => { b.disabled = false; });
    }
  }

  updateControls() {
    const panel = this.panel;
    if (!panel) return;
    const t = T[this.lang];
    const i = this.index;
    const atEnd = !this.playing && i === this.steps.length - 1 && this.t >= this.hold;
    const play = panel.querySelector('[data-story="play"]');
    play.textContent = this.playing ? `❚❚ ${t.pause}` : `▶ ${atEnd ? t.replay : t.play}`;
    play.setAttribute('aria-pressed', String(this.playing));
    panel.querySelector('[data-story="prev"]').disabled = i === 0;
    panel.querySelector('[data-story="next"]').disabled = i === this.steps.length - 1;
  }

  onKey(ev) {
    if (!this.scene || ev.defaultPrevented || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    const tag = ev.target?.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || ev.target?.isContentEditable) return;
    if (ev.key === 'ArrowRight' || ev.key === 'PageDown') this.next();
    else if (ev.key === 'ArrowLeft' || ev.key === 'PageUp') this.prev();
    else if (ev.key === 'Escape') this.close();
    else return;
    ev.preventDefault();
  }
}

export const storyPlayer = new StoryPlayer();
