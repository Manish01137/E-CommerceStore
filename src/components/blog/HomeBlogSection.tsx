import Link from "next/link";
import Image from "next/image";
import Reveal, { Stagger, StaggerItem } from "@/components/motion/Reveal";
import BlogCard from "@/components/blog/BlogCard";
import { getHomePosts } from "@/lib/blog";
import { formatDate } from "@/lib/format";

/**
 * "From our blog" band on the home page. Posts the admin ticks "Show on the
 * home page" come first, then the newest fill the remaining spots. Renders
 * nothing at all until at least one post is published.
 */
export default async function HomeBlogSection() {
  const posts = await getHomePosts(3);
  if (posts.length === 0) return null;

  const [lead, ...rest] = posts;

  return (
    <section className="bg-almond-light py-20 lg:py-28">
      <div className="mx-auto max-w-7xl px-5 lg:px-8">
        <Reveal className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow text-moss-dark">From our blog</p>
            <h2 className="mt-3 text-display">Rituals, ingredients &amp; stories</h2>
          </div>
          <Link href="/blog" className="nav-link text-sm font-semibold text-moss-deep">
            Read our blog
          </Link>
        </Reveal>

        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          {/* Lead story — large image card */}
          <Reveal>
            <Link href={`/blog/${lead.slug}`} className="group block h-full">
              <article className="relative flex h-full min-h-[26rem] flex-col justify-end overflow-hidden rounded-2xl bg-earth-deep">
                {lead.coverImage && (
                  <Image
                    src={lead.coverImage}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 40rem, 100vw"
                    className="object-cover transition-transform duration-700 ease-premium group-hover:scale-105"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-earth-deep/95 via-earth-deep/60 to-earth-deep/5" />
                <div className="relative p-7 lg:p-9">
                  {lead.category && <p className="eyebrow text-almond-light/90">{lead.category}</p>}
                  <h3 className="mt-2 font-serif text-2xl leading-snug text-almond-light lg:text-[2rem]">
                    {lead.title}
                  </h3>
                  {lead.excerpt && (
                    <p className="mt-3 line-clamp-2 max-w-lg text-almond-light/85">{lead.excerpt}</p>
                  )}
                  <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-almond-light/75">
                    {lead.publishedAt && <time dateTime={lead.publishedAt}>{formatDate(lead.publishedAt)}</time>}
                    {lead.publishedAt && " · "}
                    {lead.readingMinutes} min read
                  </p>
                </div>
              </article>
            </Link>
          </Reveal>

          {rest.length > 0 && (
            <Stagger className="grid gap-6 sm:grid-cols-2">
              {rest.map((post) => (
                <StaggerItem key={post._id} className="h-full">
                  <BlogCard post={post} />
                </StaggerItem>
              ))}
            </Stagger>
          )}
        </div>

        <div className="mt-12 flex justify-center">
          <Link href="/blog" className="btn btn-outline">
            Read our blog
          </Link>
        </div>
      </div>
    </section>
  );
}
