import type { MetadataRoute } from "next";
import { listPublishedPosts } from "@/lib/blog";
import { getFacets, listProductUpdates } from "@/lib/products";
import { absoluteUrl, categoryPath } from "@/lib/site";

// Built on request, from cached reads — new products and posts appear as
// soon as the admin saves them.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, facets, posts] = await Promise.all([
    listProductUpdates(),
    getFacets(),
    listPublishedPosts(),
  ]);

  return [
    ...["/", "/products", "/shop", "/about", "/business", "/blog"].map((p) => ({ url: absoluteUrl(p) })),
    ...facets.categories.map((c) => ({ url: absoluteUrl(categoryPath(c)) })),
    ...products.map((p) => ({ url: absoluteUrl(`/products/${p.slug}`), lastModified: p.updatedAt })),
    ...posts.map((p) => ({ url: absoluteUrl(`/blog/${p.slug}`), lastModified: p.updatedAt })),
  ];
}
