import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getProductBySlug, getRelated } from "@/lib/products";
import ProductDetail from "@/components/product/ProductDetail";
import ProductReviews from "@/components/product/ProductReviews";
import ProductCard from "@/components/product/ProductCard";
import JsonLd from "@/components/seo/JsonLd";
import { getAccountRating } from "@/lib/reviews";
import { categoryPath, pageMetadata, previewImage, snippet } from "@/lib/site";
import { breadcrumbLd, productLd } from "@/lib/structured-data";
import Reveal, { Stagger, StaggerItem } from "@/components/motion/Reveal";

// Served as a ready-made page. Admin edits and paid orders refresh it at once
// through its cached reads (lib/cache.ts); 5 minutes is only the fallback.
export const revalidate = 300;

/** Nothing pre-built at deploy time; each page is made on its first visit. */
export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Product not found" };
  return pageMetadata({
    title: product.name,
    description: snippet(product.description),
    path: `/products/${product.slug}`,
    image: previewImage(product.images[0]),
  });
}

export default async function ProductDetailPage({ params }: Props) {
  const { slug } = await params;

  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const [related, rating] = await Promise.all([
    getRelated(product, 4),
    getAccountRating(product._id),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-5 py-10 lg:px-8 lg:py-16">
      <JsonLd data={productLd(product, rating)} />
      <JsonLd
        data={breadcrumbLd([
          { name: "Home", path: "/" },
          { name: product.category, path: categoryPath(product.category) },
          { name: product.name, path: `/products/${product.slug}` },
        ])}
      />
      <ProductDetail product={product} />

      <ProductReviews productId={product._id} slug={product.slug} />

      {related.length > 0 && (
        <section className="mt-20 lg:mt-28">
          <Reveal>
            <p className="eyebrow text-moss-dark">You may also love</p>
            <h2 className="mt-3 text-display">Pairs beautifully with</h2>
          </Reveal>
          <Stagger className="mt-8 grid grid-cols-2 gap-5 lg:grid-cols-4">
            {related.map((p) => (
              <StaggerItem key={p._id}>
                <ProductCard product={p} />
              </StaggerItem>
            ))}
          </Stagger>
        </section>
      )}
    </div>
  );
}
