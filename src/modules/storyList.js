/**
 * Curated stories (project files in public/data/stories/*.twr.json).
 * Shared by the story pages (src/lib/stories.js) and the story player on the map.
 *
 * `files` maps a language to the project file. On the map the English version
 * is played as `?story=<id>`, every other language as `?story=<id>-<lang>`.
 */

export const STORIES = [
  { id: 'lebkuchen', files: { en: 'lebkuchen.twr.json', de: 'lebkuchen.de.twr.json' } }
];

/** Id of a story version on the map (`lebkuchen`, `lebkuchen-de`). */
export const mapStoryId = (id, lang = 'en') => (lang === 'en' ? id : `${id}-${lang}`);

/** Map story id → { id, lang, file, path } of the project file, or null. */
export function mapStory(storyId) {
  for (const s of STORIES) {
    for (const [lang, file] of Object.entries(s.files)) {
      if (mapStoryId(s.id, lang) === storyId) return { id: s.id, lang, file, path: `/data/stories/${file}` };
    }
  }
  return null;
}

/** Link that opens a story on the map at a step (1-based). */
export const mapStoryHref = (id, lang = 'en', step = 1) => `/map#map?story=${mapStoryId(id, lang)}&step=${step}`;

/** Static page of a story (complete without JavaScript). */
export const storyPagePath = (id, lang = 'en') => (lang === 'de' ? `/de/geschichten/${id}` : `/stories/${id}`);
