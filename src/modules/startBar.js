/**
 * Start bar of the map page: the curated supply chains and stories as one row of
 * choices above the map, plus "Show everything". A plain /map opens with the first
 * chain chosen (START_CHAIN in featured.js), so nobody starts with every place at once.
 *
 * The buttons are printed by map.astro; this module only changes the map state
 * through the callbacks and reflects the state in the row and in the chain card.
 */

import { SUPPLY_CHAINS, START_CHAIN, chainBySlug, supplyChainPath } from '../lib/featured.js';

/** Story id of a curated chain in the story player (app.js, loadChainStory). */
export const chainStoryId = (slug) => `chain-${slug}`;

/**
 * Map state rule of the chain view (the default view), used by the app's normalize step.
 * An unknown chain becomes the start chain. A place outside the chain opens the chain
 * that ends there, or else the full map; so does a country filter. Without data for the
 * chain the full map is shown. Changes `next` in place.
 *   chainIds(slug) → Set of the chain's place and route ids (empty if unknown)
 *   hasFeature(id) → whether the place exists in the data
 */
export function normalizeChain(next, { chainIds, hasFeature }) {
  if (next.view === 'chain') {
    if (!chainBySlug(next.chain)) next.chain = START_CHAIN;
    const place = next.feature && hasFeature(next.feature) ? next.feature : null;
    if (place && !chainIds(next.chain).has(place)) {
      const ending = SUPPLY_CHAINS.find(c => c.id === place);
      if (ending) next.chain = ending.slug;
      else next.view = 'overview';
    }
    if (next.country || !chainIds(next.chain).size) next.view = 'overview';
  }
  if (next.view !== 'chain') next.chain = null;
  return next;
}

/** Which choice in the row matches the state: { chain }, { story } or { overview }. */
export function activeChoice(state) {
  if (state.story && !state.story.startsWith('chain-') && state.story !== 'trade') return { story: state.story };
  if (state.view === 'chain') return { chain: state.chain };
  if (state.view === 'overview' && !state.country) return { overview: true };
  return {};
}

class StartBar {
  init({ chooseChain, chooseStory, chooseOverview }) {
    this.bar = document.getElementById('map-start-bar');
    this.card = document.getElementById('chain-card');
    this.bar?.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      if (btn.dataset.startChain) chooseChain(btn.dataset.startChain);
      else if (btn.dataset.startStory) chooseStory(btn.dataset.startStory);
      else if ('startOverview' in btn.dataset) chooseOverview();
      btn.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    });
    document.getElementById('chain-card-play')?.addEventListener('click', () => {
      if (this.chain) chooseStory(chainStoryId(this.chain));
    });
  }

  sync(state) {
    const choice = activeChoice(state);
    this.bar?.querySelectorAll('button').forEach(btn => {
      const on = Boolean(
        (btn.dataset.startChain && btn.dataset.startChain === choice.chain) ||
        (btn.dataset.startStory && btn.dataset.startStory === choice.story) ||
        ('startOverview' in btn.dataset && choice.overview)
      );
      btn.setAttribute('aria-pressed', String(on));
    });
    this.renderCard(state);
  }

  /** The chosen chain in a sentence: its question, route and the way on (story, page). */
  renderCard(state) {
    const entry = state.view === 'chain' && !state.story ? chainBySlug(state.chain) : null;
    this.chain = entry?.slug || null;
    if (!this.card) return;
    this.card.classList.toggle('hidden', !entry);
    if (!entry) return;
    const set = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
    set('chain-card-resource', entry.resource);
    set('chain-card-title', entry.title);
    set('chain-card-question', entry.question);
    set('chain-card-route', entry.route);
    const dot = document.getElementById('chain-card-dot');
    if (dot) dot.className = `inline-block w-2 h-2 rounded-full ${entry.dotClass}`;
    const page = document.getElementById('chain-card-page');
    if (page) page.href = supplyChainPath(entry.slug);
  }
}

export const startBar = new StartBar();
