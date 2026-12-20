import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { isUuid } from "@/lib/format";
import { toBlogPostDTO } from "@/lib/blog";
import { blogPostSchema, uniqueBlogSlug } from "@/lib/blog-admin";
import { DB_ENABLED, DEMO_MESSAGE } from "@/lib/demo";
import { invalidate, TAGS } from "@/lib/cache";

type Params = { params: Promise<{ id: string }> };

export async function PUT(req: NextRequest, { params }: Params) {
  if (!DB_ENABLED) {
    return NextResponse.json({ error: DEMO_MESSAGE }, { status: 503 });
  }
  const session = await getSession();
  if (session?.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const parsed = blogPostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid post" },
      { status: 400 }
    );
  }

  const existing = await prisma.blogPost.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // slug is resolved separately (uniqueness), so it is left out of `data`.
  const { slug, author, ...data } = parsed.data;
  const post = await prisma.blogPost.update({
    where: { id },
    data: {
      ...data,
      author: author || "Ethereal Artisan",
      slug: await uniqueBlogSlug({ slug, title: data.title }, id),
      // First publish stamps the date; later edits and unpublish/republish keep it.
      publishedAt: existing.publishedAt ?? (data.published ? new Date() : null),
    },
  });
  invalidate(TAGS.blog);
  return NextResponse.json({ post: toBlogPostDTO(post) });
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  if (!DB_ENABLED) {
    return NextResponse.json({ error: DEMO_MESSAGE }, { status: 503 });
  }
  const session = await getSession();
  if (session?.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const existing = await prisma.blogPost.findUnique({ where: { id }, select: { id: true } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.blogPost.delete({ where: { id } });
  invalidate(TAGS.blog);
  return NextResponse.json({ ok: true });
}
