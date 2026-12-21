import { revalidateTag, unstable_cache } from "next/cache";

/**
 * Server-side cache for storefront reads.
 *
 * The site's database (Supabase, Singapore) is a long round trip from the
 * serverless functions that render pages, and every page used to query it
 * on every single visit. Catalogue data changes rarely — only when an admin
 * edits something or an order is paid — so reads are cached and the cache is
 * cleared at exactly those moments via `invalidate()`.
 *
 * REVALIDATE_SECONDS is only a safety net for changes made outside the app
 * (e.g. editing a row directly in Supabase): they show up within 5 minutes.
 */
export const TAGS = {
  products: "products",
  categories: "categories",
  blog: "blog",
  reviews: "reviews",
} as const;

export type CacheTag = (typeof TAGS)[keyof typeof TAGS];

const REVALIDATE_SECONDS = 300;

/** Cache an async read under `key`; its arguments become part of the cache key. */
export function cached<A extends unknown[], R>(
  fn: (...args: A) => Promise<R>,
  key: string,
  tags: CacheTag[]
): (...args: A) => Promise<R> {
  return unstable_cache(fn, [key], { tags, revalidate: REVALIDATE_SECONDS });
}

/**
 * Drop cached reads for these tags right away, so the next visitor sees the
 * change. Never throws: a cache hiccup must not fail the admin's save or a
 * customer's paid order (the 5-minute safety net still applies).
 */
export function invalidate(...tags: CacheTag[]): void {
  for (const tag of tags) {
    try {
      revalidateTag(tag, { expire: 0 });
    } catch (err) {
      console.error(`cache: revalidateTag(${tag}) failed`, err);
    }
  }
}
