import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { toBlogPostDTO } from "@/lib/blog";
import { blogPostSchema, uniqueBlogSlug } from "@/lib/blog-admin";
import { DB_ENABLED, DEMO_MESSAGE } from "@/lib/demo";
import { invalidate, TAGS } from "@/lib/cache";

/** Every post, drafts included — admin only. */
export async function GET() {
  if (!DB_ENABLED) {
    return NextResponse.json({ error: DEMO_MESSAGE }, { status: 503 });
  }
  const session = await getSession();
  if (session?.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const posts = await prisma.blogPost.findMany({ orderBy: { updatedAt: "desc" } });
  return NextResponse.json({ posts: posts.map(toBlogPostDTO) });
}

export async function POST(req: NextRequest) {
  if (!DB_ENABLED) {
    return NextResponse.json({ error: DEMO_MESSAGE }, { status: 503 });
  }
  const session = await getSession();
  if (session?.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = blogPostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid post" },
      { status: 400 }
    );
  }

  // slug is resolved separately (uniqueness), so it is left out of `data`.
  const { slug, author, ...data } = parsed.data;
  const post = await prisma.blogPost.create({
    data: {
      ...data,
      author: author || "Ethereal Artisan",
      slug: await uniqueBlogSlug({ slug, title: data.title }),
      publishedAt: data.published ? new Date() : null,
    },
  });
  invalidate(TAGS.blog);
  return NextResponse.json({ post: toBlogPostDTO(post) }, { status: 201 });
}
