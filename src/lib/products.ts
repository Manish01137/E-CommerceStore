import { DB_ENABLED } from "@/lib/demo";
import { cached, TAGS } from "@/lib/cache";
import { type ProductDTO } from "@/lib/types";
import { listCategoryNames } from "@/lib/categories";
import {
  filterCatalogue,
  catalogueBySlug,
  catalogueFeatured,
  catalogueRelated,
  catalogueSorted,
} from "@/lib/catalogue";

/**
 * Product reads, resolved against Postgres when a database is configured and
 * against the static catalogue otherwise. Every product read in the app goes
 * through here, so the storefront renders identically with or without a DB.
 */

async function db() {
  const { prisma } = await import("@/lib/db");
  return prisma;
}

type SortKey = "popular" | "newest" | "price-asc" | "price-desc";

function orderBy(sort: string | null | undefined) {
  const key = (sort ?? "popular") as SortKey;
  switch (key) {
    case "newest":
      return { createdAt: "desc" as const };
    case "price-asc":
      return { price: "asc" as const };
    case "price-desc":
      return { price: "desc" as const };
    default:
      return { sold: "desc" as const };
  }
}

/**
 * Scents live in a text[] column, and Postgres can't do a case-insensitive
 * partial match inside an array. So resolve which scent values the query
 * matches first, then match those exactly with `hasSome`. Without this,
 * searching "honey" would miss the products whose Honey variant is the only
 * place that word appears.
 */
async function scentsMatching(q: string): Promise<string[]> {
  const prisma = await db();
  const rows = await prisma.product.findMany({
    where: { active: true },
    select: { scents: true },
  });
  const needle = q.toLowerCase();
  const matched = new Set<string>();
  for (const row of rows) {
    for (const s of row.scents) {
      if (s.toLowerCase().includes(needle)) matched.add(s);
    }
  }
  return [...matched];
}

async function listProductsUncached(opts: {
  category?: string | null;
  scent?: string | null;
  q?: string | null;
  sort?: string | null;
  /** Admin-only: include hidden (active: false) products too. */
  includeInactive?: boolean;
}): Promise<ProductDTO[]> {
  if (!DB_ENABLED) return filterCatalogue(opts);

  const prisma = await db();
  const { toProductDTO } = await import("@/lib/map");

  const q = opts.q?.trim();
  const matchedScents = q ? await scentsMatching(q) : [];

  const rows = await prisma.product.findMany({
    where: {
      ...(opts.includeInactive ? {} : { active: true }),
      ...(opts.category ? { category: opts.category } : {}),
      ...(opts.scent ? { scents: { has: opts.scent } } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" as const } },
              { description: { contains: q, mode: "insensitive" as const } },
              { category: { contains: q, mode: "insensitive" as const } },
              { ingredients: { contains: q, mode: "insensitive" as const } },
              ...(matchedScents.length ? [{ scents: { hasSome: matchedScents } }] : []),
            ],
          }
        : {}),
    },
    orderBy: orderBy(opts.sort),
  });
  return rows.map(toProductDTO);
}

async function getProductBySlugUncached(slug: string): Promise<ProductDTO | null> {
  if (!DB_ENABLED) return catalogueBySlug(slug);

  const prisma = await db();
  const { toProductDTO } = await import("@/lib/map");
  const row = await prisma.product.findFirst({ where: { slug, active: true } });
  return row ? toProductDTO(row) : null;
}

async function getFeaturedUncached(limit = 4): Promise<ProductDTO[]> {
  if (!DB_ENABLED) return catalogueFeatured(limit);

  const prisma = await db();
  const { toProductDTO } = await import("@/lib/map");
  const rows = await prisma.product.findMany({
    where: { featured: true, active: true },
    orderBy: { sold: "desc" },
    take: limit,
  });
  return rows.map(toProductDTO);
}

async function getRelatedUncached(product: ProductDTO, limit = 4): Promise<ProductDTO[]> {
  if (!DB_ENABLED) return catalogueRelated(product, limit);

  const prisma = await db();
  const { toProductDTO } = await import("@/lib/map");
  const rows = await prisma.product.findMany({
    where: {
      active: true,
      id: { not: product._id },
      OR: [
        { category: product.category },
        { scents: { hasSome: product.scents } },
      ],
    },
    orderBy: { sold: "desc" },
    take: limit,
  });
  return rows.map(toProductDTO);
}

async function getByUncached(
  sort: "popular" | "newest",
  limit = 4
): Promise<ProductDTO[]> {
  if (!DB_ENABLED) return catalogueSorted(sort, limit);

  const prisma = await db();
  const { toProductDTO } = await import("@/lib/map");
  const rows = await prisma.product.findMany({
    where: { active: true },
    orderBy: orderBy(sort),
    take: limit,
  });
  return rows.map(toProductDTO);
}

export interface Facets {
  categories: string[];
  scents: string[];
}

/**
 * Filter options built from what's actually in the catalogue, so adding a
 * product with a new scent surfaces it in the filter with no code change.
 */
async function getFacetsUncached(): Promise<Facets> {
  const all = await listProducts({});
  const categoriesPresent = new Set<string>();
  const scents = new Set<string>();
  for (const p of all) {
    categoriesPresent.add(p.category);
    p.scents.forEach((s) => scents.add(s));
  }
  const orderedNames = await listCategoryNames();
  return {
    // Keep categories in their admin-configured order, not alphabetical
    categories: orderedNames.filter((c) => categoriesPresent.has(c)),
    scents: [...scents].sort((a, b) => a.localeCompare(b)),
  };
}

// ── Cached exports ──────────────────────────────────────────────────────
// Storefront reads are served from the server cache (see lib/cache.ts) and
// refreshed whenever an admin edits products/categories or an order is paid.

/** Slug + last change of every visible product, for the sitemap. */
async function listProductUpdatesUncached(): Promise<{ slug: string; updatedAt?: string }[]> {
  if (!DB_ENABLED) return filterCatalogue({}).map((p) => ({ slug: p.slug }));
  const prisma = await db();
  const rows = await prisma.product.findMany({
    where: { active: true },
    select: { slug: true, updatedAt: true },
    orderBy: { slug: "asc" },
  });
  return rows.map((r) => ({ slug: r.slug, updatedAt: r.updatedAt.toISOString() }));
}
export const listProductUpdates = cached(listProductUpdatesUncached, "products:updates", [TAGS.products]);

type ListOpts = Parameters<typeof listProductsUncached>[0];
const listProductsCached = cached(listProductsUncached, "products:list", [TAGS.products]);

export async function listProducts(opts: ListOpts): Promise<ProductDTO[]> {
  // The admin panel (hidden products included) always reads live data.
  return opts.includeInactive ? listProductsUncached(opts) : listProductsCached(opts);
}

export const getProductBySlug = cached(getProductBySlugUncached, "products:bySlug", [TAGS.products]);
export const getFeatured = cached(getFeaturedUncached, "products:featured", [TAGS.products]);
export const getBy = cached(getByUncached, "products:by", [TAGS.products]);
export const getFacets = cached(getFacetsUncached, "products:facets", [TAGS.products, TAGS.categories]);

const getRelatedCached = cached(
  (id: string, category: string, scents: string[], limit: number) =>
    getRelatedUncached({ _id: id, category, scents } as ProductDTO, limit),
  "products:related",
  [TAGS.products]
);

/** Keyed on just the fields the query uses, not the whole product object. */
export function getRelated(product: ProductDTO, limit = 4): Promise<ProductDTO[]> {
  return getRelatedCached(product._id, product.category, product.scents, limit);
}
