import { cache } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import Reveal, { Stagger, StaggerItem } from "@/components/motion/Reveal";
import Markdown from "@/components/blog/Markdown";
import BlogCard from "@/components/blog/BlogCard";
import ProductCard from "@/components/product/ProductCard";
import { getMorePosts, getProductsByIds, getPublishedPostBySlug } from "@/lib/blog";
import { formatDate } from "@/lib/format";
import JsonLd from "@/components/seo/JsonLd";
import { pageMetadata, previewImage, SITE_NAME, snippet } from "@/lib/site";
import { blogPostingLd, breadcrumbLd } from "@/lib/structured-data";

// Served as a ready-made page. Admin edits and paid orders refresh it at once
// through its cached reads (lib/cache.ts); 5 minutes is only the fallback.
export const revalidate = 300;

/** Nothing pre-built at deploy time; each page is made on its first visit. */
export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ slug: string }> };

// generateMetadata and the page both need the post — cache() makes that one query.
const getPost = cache(getPublishedPostBySlug);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post) return { title: "Post not found" };

  // A custom SEO title that already names the brand is used as is, so the
  // brand never appears twice.
  const title = post.metaTitle || post.title;
  return pageMetadata({
    title,
    absoluteTitle: title.includes(SITE_NAME),
    description: snippet(post.metaDescription || post.excerpt || post.content.replace(/[#*>`]/g, ""), 160),
    path: `/blog/${post.slug}`,
    image: previewImage(post.coverImage, true),
    imageAlt: post.title,
    article: {
      publishedTime: post.publishedAt ?? undefined,
      modifiedTime: post.updatedAt,
      authors: [post.author],
    },
  });
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post) notFound();

  const [products, more] = await Promise.all([
    getProductsByIds(post.productIds),
    getMorePosts(post, 3),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-5 py-10 lg:px-8 lg:py-16">
      <JsonLd data={blogPostingLd(post)} />
      <JsonLd
        data={breadcrumbLd([
          { name: "Home", path: "/" },
          { name: "Blog", path: "/blog" },
          { name: post.title, path: `/blog/${post.slug}` },
        ])}
      />
      <article>
        <header className="mx-auto max-w-3xl">
          <Link
            href="/blog"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-earth transition-colors hover:text-moss-deep"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
              <path d="M15 5 L8 12 L15 19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            All posts
          </Link>
          {post.category && (
            <p className="eyebrow mt-8 text-moss-dark">
              <Link href={`/blog?category=${encodeURIComponent(post.category)}`} className="hover:text-moss-deep">
                {post.category}
              </Link>
            </p>
          )}
          <h1 className="mt-3 text-hero-sm md:text-5xl md:leading-[1.1]">{post.title}</h1>
          {post.excerpt && <p className="mt-5 text-lg leading-relaxed text-earth">{post.excerpt}</p>}
          <p className="mt-6 text-sm font-semibold text-earth">
            {post.author}
            {post.publishedAt && (
              <>
                {" · "}
                <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>
              </>
            )}
            {" · "}
            {post.readingMinutes} min read
          </p>
        </header>

        {post.coverImage && (
          <div className="relative mx-auto mt-10 aspect-[16/9] max-w-5xl overflow-hidden rounded-2xl bg-sand-light">
            <Image
              src={post.coverImage}
              alt={post.title}
              fill
              priority
              sizes="(min-width: 1024px) 64rem, 100vw"
              className="object-cover"
            />
          </div>
        )}

        <Markdown source={post.content} className="mx-auto mt-12 max-w-3xl" />
      </article>

      {products.length > 0 && (
        <section className="mt-20 lg:mt-24">
          <Reveal>
            <p className="eyebrow text-moss-dark">Shop the post</p>
            <h2 className="mt-3 text-display">Featured in this story</h2>
          </Reveal>
          <Stagger className="mt-8 grid grid-cols-2 gap-5 lg:grid-cols-4">
            {products.map((p) => (
              <StaggerItem key={p._id}>
                <ProductCard product={p} />
              </StaggerItem>
            ))}
          </Stagger>
        </section>
      )}

      {more.length > 0 && (
        <section className="mt-20 lg:mt-24">
          <Reveal>
            <p className="eyebrow text-moss-dark">Keep reading</p>
            <h2 className="mt-3 text-display">More from the blog</h2>
          </Reveal>
          <Stagger className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {more.map((p) => (
              <StaggerItem key={p._id} className="h-full">
                <BlogCard post={p} />
              </StaggerItem>
            ))}
          </Stagger>
        </section>
      )}
    </div>
  );
}
