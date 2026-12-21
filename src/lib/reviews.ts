import type { ReviewDTO } from "@/lib/types";
import { DB_ENABLED } from "@/lib/demo";
import { cached, TAGS } from "@/lib/cache";

export interface ProductRating {
  average: number;
  count: number;
  reviews: Pick<ReviewDTO, "authorName" | "rating" | "title" | "comment" | "createdAt">[];
}

/**
 * The rating we're willing to state to Google. Only reviews written from a
 * customer account count: rows with no userId are starter/curated content
 * (see scripts/seed.mjs), and marking those up as customer ratings breaks
 * Google's review policy and can cost the whole site its rich results.
 */
async function getAccountRatingUncached(productId: string): Promise<ProductRating | null> {
  if (!DB_ENABLED) return null;
  const { prisma } = await import("@/lib/db");
  const where = { productId, userId: { not: null } };
  const [agg, rows] = await Promise.all([
    prisma.review.aggregate({ where, _avg: { rating: true }, _count: true }),
    prisma.review.findMany({ where, orderBy: { createdAt: "desc" }, take: 5 }),
  ]);
  if (agg._count === 0) return null;
  return {
    average: Math.round((agg._avg.rating ?? 0) * 10) / 10,
    count: agg._count,
    reviews: rows.map((r) => ({
      authorName: r.authorName,
      rating: r.rating,
      title: r.title,
      comment: r.comment,
      createdAt: r.createdAt.toISOString(),
    })),
  };
}

export const getAccountRating = cached(getAccountRatingUncached, "reviews:rating", [TAGS.reviews]);
