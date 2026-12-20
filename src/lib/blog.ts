import type { BlogPost } from "@/generated/prisma";
import type { BlogPostDTO, ProductDTO } from "@/lib/types";
import { DB_ENABLED } from "@/lib/demo";
import { isUuid } from "@/lib/format";
import { toProductDTO } from "@/lib/map";
import { CATALOGUE } from "@/lib/catalogue";
import { cached, TAGS } from "@/lib/cache";

/**
 * Blog reads for the public pages. Only published posts are ever returned
 * from here; the admin API reads drafts directly.
 *
 * Products are only ever *read* here (to show "shop the post" cards) — the
 * blog never writes to the products table.
 *
 * In preview mode (no database) there are no posts, and the blog renders its
 * empty state instead of erroring.
 */

async function db() {
  const { prisma } = await import("@/lib/db");
  return prisma;
}

export function readingMinutes(markdown: string): number {
  const words = markdown.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

export function toBlogPostDTO(p: BlogPost): BlogPostDTO {
  return {
    _id: p.id,
    title: p.title,
    slug: p.slug,
    excerpt: p.excerpt,
    content: p.content,
    coverImage: p.coverImage,
    category: p.category,
    author: p.author,
    metaTitle: p.metaTitle,
    metaDescription: p.metaDescription,
    productIds: p.productIds,
    published: p.published,
    featured: p.featured,
    publishedAt: p.publishedAt ? p.publishedAt.toISOString() : null,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    readingMinutes: readingMinutes(p.content),
  };
}

const PUBLISHED_ORDER = [{ publishedAt: "desc" as const }, { createdAt: "desc" as const }];

async function listPublishedPostsUncached(category: string | null): Promise<BlogPostDTO[]> {
  if (!DB_ENABLED) return [];
  const prisma = await db();
  const rows = await prisma.blogPost.findMany({
    where: { published: true, ...(category ? { category } : {}) },
    orderBy: PUBLISHED_ORDER,
  });
  return rows.map(toBlogPostDTO);
}

async function listBlogCategoriesUncached(): Promise<string[]> {
  if (!DB_ENABLED) return [];
  const prisma = await db();
  const rows = await prisma.blogPost.findMany({
    where: { published: true, category: { not: "" } },
    select: { category: true },
    distinct: ["category"],
  });
  return rows.map((r) => r.category).sort((a, b) => a.localeCompare(b));
}

async function getPublishedPostBySlugUncached(slug: string): Promise<BlogPostDTO | null> {
  if (!DB_ENABLED) return null;
  const prisma = await db();
  const row = await prisma.blogPost.findFirst({ where: { slug, published: true } });
  return row ? toBlogPostDTO(row) : null;
}

/** Other published posts — same category first, then the most recent. */
async function getMorePostsUncached(postId: string, category: string, limit: number): Promise<BlogPostDTO[]> {
  if (!DB_ENABLED) return [];
  const prisma = await db();
  const sameCategory = category
    ? await prisma.blogPost.findMany({
        where: { published: true, category, id: { not: postId } },
        orderBy: PUBLISHED_ORDER,
        take: limit,
      })
    : [];
  const rest =
    sameCategory.length < limit
      ? await prisma.blogPost.findMany({
          where: { published: true, id: { notIn: [postId, ...sameCategory.map((p) => p.id)] } },
          orderBy: PUBLISHED_ORDER,
          take: limit - sameCategory.length,
        })
      : [];
  return [...sameCategory, ...rest].map(toBlogPostDTO);
}

/**
 * Active products for the given ids, in the order given. Ids that don't
 * resolve (deleted or hidden products, malformed ids) are skipped.
 */
async function getProductsByIdsUncached(ids: string[]): Promise<ProductDTO[]> {
  const valid = ids.filter(isUuid);
  if (valid.length === 0) return [];

  let found: ProductDTO[];
  if (DB_ENABLED) {
    const prisma = await db();
    const rows = await prisma.product.findMany({ where: { id: { in: valid }, active: true } });
    found = rows.map(toProductDTO);
  } else {
    found = CATALOGUE.filter((p) => valid.includes(p._id) && p.active);
  }
  const byId = new Map(found.map((p) => [p._id, p]));
  return valid.map((id) => byId.get(id)).filter((p): p is ProductDTO => Boolean(p));
}

/** Posts for the home page: pinned ("featured") posts first, then the newest. */
async function getHomePostsUncached(limit: number): Promise<BlogPostDTO[]> {
  if (!DB_ENABLED) return [];
  const prisma = await db();
  const rows = await prisma.blogPost.findMany({
    where: { published: true },
    orderBy: [{ featured: "desc" }, ...PUBLISHED_ORDER],
    take: limit,
  });
  return rows.map(toBlogPostDTO);
}

// ── Cached exports (see lib/cache.ts) ───────────────────────────────────

const listPublishedPostsCached = cached(listPublishedPostsUncached, "blog:list", [TAGS.blog]);
export function listPublishedPosts(opts: { category?: string | null } = {}): Promise<BlogPostDTO[]> {
  return listPublishedPostsCached(opts.category ?? null);
}

export const listBlogCategories = cached(listBlogCategoriesUncached, "blog:categories", [TAGS.blog]);
export const getPublishedPostBySlug = cached(getPublishedPostBySlugUncached, "blog:bySlug", [TAGS.blog]);
export const getHomePosts = cached(getHomePostsUncached, "blog:home", [TAGS.blog]);

const getMorePostsCached = cached(getMorePostsUncached, "blog:more", [TAGS.blog]);
/** Other published posts — same category first, then the most recent. */
export function getMorePosts(post: BlogPostDTO, limit = 3): Promise<BlogPostDTO[]> {
  return getMorePostsCached(post._id, post.category, limit);
}

/**
 * Active products for the given ids, in the order given. Ids that don't
 * resolve (deleted or hidden products, malformed ids) are skipped.
 */
export const getProductsByIds = cached(getProductsByIdsUncached, "blog:products", [TAGS.products]);
