import type { Metadata } from "next";
import { pageMetadata } from "@/lib/site";
import Link from "next/link";
import Reveal, { Stagger, StaggerItem } from "@/components/motion/Reveal";
import BlogCard from "@/components/blog/BlogCard";
import { listBlogCategories, listPublishedPosts } from "@/lib/blog";

export const metadata: Metadata = pageMetadata({
  title: "Blog",
  description:
    "Skincare notes, natural ingredients and small-batch stories from Ethereal Artisan.",
  path: "/blog",
});

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ category?: string }>;

export default async function BlogPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const categories = await listBlogCategories();
  const active = params.category && categories.includes(params.category) ? params.category : null;
  const posts = await listPublishedPosts({ category: active });

  return (
    <div className="mx-auto max-w-7xl px-5 py-12 lg:px-8 lg:py-16">
      <Reveal>
        <p className="eyebrow text-moss-dark">Blog</p>
        <h1 className="mt-3 text-display md:text-5xl">Notes from Ethereal Artisan</h1>
        <p className="mt-4 max-w-xl text-earth">
          Skincare rituals, the ingredients we love and stories from our small-batch kitchen.
        </p>
      </Reveal>

      {categories.length > 0 && (
        <nav aria-label="Blog categories" className="mt-8 flex flex-wrap gap-2">
          <CategoryChip href="/blog" label="All" active={!active} />
          {categories.map((c) => (
            <CategoryChip
              key={c}
              href={`/blog?category=${encodeURIComponent(c)}`}
              label={c}
              active={active === c}
            />
          ))}
        </nav>
      )}

      {posts.length === 0 ? (
        <div className="mt-12 rounded-2xl border border-sand bg-almond-light p-10 text-center">
          <p className="font-serif text-xl">New stories are on their way</p>
          <p className="mt-2 text-sm text-earth">
            In the meantime, take a look around the{" "}
            <Link href="/products" className="font-semibold text-moss-deep underline underline-offset-2">
              shop
            </Link>
            .
          </p>
        </div>
      ) : (
        <Stagger className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((post) => (
            <StaggerItem key={post._id} className="h-full">
              <BlogCard post={post} />
            </StaggerItem>
          ))}
        </Stagger>
      )}
    </div>
  );
}

function CategoryChip({ href, label, active }: { href: string; label: string; active: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors ${
        active
          ? "border-moss bg-moss text-almond-light"
          : "border-sand bg-almond-light text-earth hover:border-moss hover:text-moss-deep"
      }`}
    >
      {label}
    </Link>
  );
}
