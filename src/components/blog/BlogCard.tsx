import Link from "next/link";
import Image from "next/image";
import type { BlogPostDTO } from "@/lib/types";
import { formatDate } from "@/lib/format";

export default function BlogCard({ post }: { post: BlogPostDTO }) {
  return (
    <Link href={`/blog/${post.slug}`} className="group block h-full">
      <article className="card card-hover flex h-full flex-col overflow-hidden">
        <div className="relative aspect-[16/10] overflow-hidden bg-sand-light">
          {post.coverImage ? (
            <Image
              src={post.coverImage}
              alt=""
              fill
              sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
              className="object-cover transition-transform duration-700 ease-premium group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full items-center justify-center bg-gradient-to-br from-sage-light to-sand-light">
              <Image
                src="/brand/logo-compact.png"
                alt=""
                width={277}
                height={87}
                className="h-12 w-auto opacity-60"
              />
            </div>
          )}
        </div>
        <div className="flex flex-1 flex-col p-6">
          {post.category && <p className="eyebrow text-moss-dark">{post.category}</p>}
          <h2 className="mt-2 font-serif text-title transition-colors group-hover:text-moss-deep">
            {post.title}
          </h2>
          {post.excerpt && (
            <p className="mt-3 line-clamp-3 text-[0.95rem] leading-relaxed text-earth">
              {post.excerpt}
            </p>
          )}
          <p className="mt-auto pt-5 text-xs font-semibold uppercase tracking-wider text-earth/80">
            {post.publishedAt && <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>}
            {post.publishedAt && " · "}
            {post.readingMinutes} min read
          </p>
        </div>
      </article>
    </Link>
  );
}
