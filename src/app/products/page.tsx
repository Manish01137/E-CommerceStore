import { Suspense } from "react";
import type { Metadata } from "next";
import Reveal from "@/components/motion/Reveal";
import { getFacets, listProducts } from "@/lib/products";
import ProductsBrowser from "@/components/product/ProductsBrowser";
import { formatINR } from "@/lib/format";
import { categoryPath, pageMetadata, previewImage, snippet } from "@/lib/site";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ category?: string; scent?: string; sort?: string }>;

/**
 * Each category is its own page to Google (own title, description, address).
 * Scent and sort are just views of the same products, so they point back to
 * the category or full list instead of competing with it as duplicates.
 */
export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const { category } = await searchParams;
  const products = typeof category === "string" ? await listProducts({ category }) : [];
  if (!category || products.length === 0) {
    return pageMetadata({
      title: "Products",
      description:
        "The full Ethereal Artisan catalogue — organic lotions, face creams, bath salts, clays, scrubs and soaps.",
      path: "/products",
    });
  }
  const from = formatINR(Math.min(...products.map((p) => p.price)));
  return pageMetadata({
    title: category,
    description: snippet(
      `Shop ${category} by Ethereal Artisan, handmade in small batches, from ${from}: ${products.map((p) => p.name).join(", ")}`
    ),
    path: categoryPath(category),
    image: previewImage(products[0].images[0]),
  });
}

export default async function ProductsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  // Fetched with the same default filters ProductsBrowser starts with, so its
  // first render already has data instead of re-fetching an identical list
  // client-side — one fewer full round trip on the page every visitor hits.
  const [facets, initialProducts] = await Promise.all([
    getFacets(),
    listProducts({
      category: params.category ?? null,
      scent: params.scent ?? null,
      sort: params.sort ?? null,
    }),
  ]);
  return (
    <div className="mx-auto max-w-7xl px-5 py-12 lg:px-8 lg:py-16">
      <Reveal>
        <p className="eyebrow text-moss-dark">The Catalogue</p>
        <h1 className="mt-3 text-display md:text-5xl">Everything we make</h1>
        <p className="mt-4 max-w-xl text-earth">
          Hand-poured soaps, amino-acid face washes, bath salts, face packs and
          travel kits — one promise, nothing your skin doesn&apos;t need.
        </p>
      </Reveal>
      <Suspense>
        <ProductsBrowser facets={facets} initialProducts={initialProducts} />
      </Suspense>
    </div>
  );
}
