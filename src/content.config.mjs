/**
 * Content collections (SEO plan sections 4 and 8): human-written texts,
 * published only after review (E14).
 *
 * - editorial: background texts on country and resource pages. Data sentences
 *   stay in the page templates. How to write one: src/content/editorial/README.md
 * - insights: articles under /insights/<slug> (MDX, with embedded map views and
 *   story steps). How to write one: src/content/insights/README.md
 */
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const sources = z.array(z.object({
  title: z.string().min(1),
  url: z.url()
})).min(1);

const editorial = defineCollection({
  // countries/<slug>.md, resources/<slug>.md; files starting with _ are templates
  loader: glob({ pattern: '{countries,resources}/[!_]*.md', base: './src/content/editorial' }),
  schema: z.object({
    author: z.string().min(1),
    /** Both review fields are required for publication; without them the text only shows in `npm run dev`. */
    reviewed_by: z.string().min(1).optional(),
    reviewed_at: z.coerce.date().optional(),
    sources
  })
});

const insights = defineCollection({
  // <slug>.mdx (English), <slug>.de.mdx (German); files starting with _ are templates.
  // The id keeps the language suffix: "lithium-in-batteries", "lithium-in-batteries.de".
  loader: glob({ pattern: '[!_]*.mdx', base: './src/content/insights', generateId: ({ entry }) => entry.replace(/\.mdx$/, '') }),
  schema: z.object({
    title: z.string().min(1).max(110),
    /** Meta description and teaser on the index page. */
    description: z.string().min(50).max(155),
    author: z.string().min(1),
    /** Both review fields are required for publication; without them the article only shows in `npm run dev`. */
    reviewed_by: z.string().min(1).optional(),
    reviewed_at: z.coerce.date().optional(),
    /** First publication (default: reviewed_at) and last substantial change (default: publication). */
    published_at: z.coerce.date().optional(),
    updated_at: z.coerce.date().optional(),
    /** Link preview, 1200 × 630 PNG or JPEG under public/ (default: the site image). */
    image: z.string().regex(/^\/.+\.(png|jpe?g)$/i, 'a path under public/, ending in .png or .jpg').optional(),
    image_alt: z.string().min(1).optional(),
    sources
  }).refine(d => !d.image || d.image_alt, { message: 'image needs image_alt', path: ['image_alt'] })
});

export const collections = { editorial, insights };
