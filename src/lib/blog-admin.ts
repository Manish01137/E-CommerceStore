import { z } from "zod";
import { prisma } from "@/lib/db";
import { isUuid, slugify } from "@/lib/format";

/** Shared by POST /api/admin/blog and PUT /api/admin/blog/[id]. */
export const blogPostSchema = z.object({
  title: z.string().trim().min(3, "Give the post a title (3+ characters)").max(160),
  slug: z.string().trim().max(120).optional().default(""),
  excerpt: z.string().trim().max(300, "Keep the summary under 300 characters").optional().default(""),
  content: z.string().trim().min(1, "Write the post body"),
  coverImage: z.string().trim().max(500).optional().default(""),
  category: z.string().trim().max(60).optional().default(""),
  author: z.string().trim().max(80).optional().default(""),
  metaTitle: z.string().trim().max(70, "SEO title should be 70 characters or fewer").optional().default(""),
  metaDescription: z
    .string()
    .trim()
    .max(170, "SEO description should be 170 characters or fewer")
    .optional()
    .default(""),
  productIds: z
    .array(z.string().refine(isUuid, "Invalid product"))
    .max(8, "Pick up to 8 products")
    .optional()
    .default([]),
  published: z.boolean().optional().default(false),
  featured: z.boolean().optional().default(false),
});

export type BlogPostInput = z.infer<typeof blogPostSchema>;

/**
 * A URL-safe slug that no *other* post uses. Prefers the admin's custom slug,
 * falls back to the title, and adds a short suffix on collision.
 */
export async function uniqueBlogSlug(input: { slug: string; title: string }, excludeId?: string) {
  let base = slugify(input.slug || input.title).replace(/^-+|-+$/g, "");
  if (!base) base = `post-${Date.now().toString(36)}`;

  const taken = await prisma.blogPost.findFirst({
    where: { slug: base, ...(excludeId ? { id: { not: excludeId } } : {}) },
    select: { id: true },
  });
  return taken ? `${base}-${Date.now().toString(36)}` : base;
}
