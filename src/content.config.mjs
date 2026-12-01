/**
 * Content collections (SEO plan section 4): the editorial background texts on
 * country and resource pages. Data sentences stay in the page templates; these
 * files hold the human-written context, published only after review (E14).
 * How to write one: src/content/editorial/README.md
 */
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const editorial = defineCollection({
  // countries/<slug>.md, resources/<slug>.md; German translations in de/countries/<slug>.md
  // (same English slug, docs/b4-de-plan.md); files starting with _ are templates
  loader: glob({ pattern: '{,de/}{countries,resources}/[!_]*.md', base: './src/content/editorial' }),
  schema: z.object({
    author: z.string().min(1),
    /** Both review fields are required for publication; without them the text only shows in `npm run dev`. */
    reviewed_by: z.string().min(1).optional(),
    reviewed_at: z.coerce.date().optional(),
    sources: z.array(z.object({
      title: z.string().min(1),
      url: z.url()
    })).min(1)
  })
});

export const collections = { editorial };
