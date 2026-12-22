import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";

/**
 * Database-backed rate limiting. Netlify runs the site as many short-lived
 * serverless instances, so a counter held in memory would reset constantly;
 * the hits are kept in the rate_limit_hits table instead.
 *
 * Fails open: if the database check itself errors, the request is allowed —
 * a rate-limit hiccup must never lock customers out of signing in.
 */

/** The visitor's IP as Netlify reports it (falls back to proxy headers). */
export function clientIp(req: NextRequest): string {
  return (
    req.headers.get("x-nf-client-connection-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown"
  );
}

/** True when any key has `limit` or more hits in the last `windowMinutes`. */
export async function isLimited(keys: string[], limit: number, windowMinutes: number): Promise<boolean> {
  try {
    const since = new Date(Date.now() - windowMinutes * 60_000);
    const rows = await prisma.rateLimitHit.groupBy({
      by: ["key"],
      where: { key: { in: keys }, createdAt: { gte: since } },
      _count: { _all: true },
    });
    return rows.some((r) => r._count._all >= limit);
  } catch (err) {
    console.error("rate-limit: check failed", err);
    return false;
  }
}

/** Record one hit against each key, and prune hits older than a day. */
export async function recordHit(keys: string[]): Promise<void> {
  try {
    await prisma.rateLimitHit.createMany({ data: keys.map((key) => ({ key })) });
    if (Math.random() < 0.05) {
      await prisma.rateLimitHit.deleteMany({
        where: { createdAt: { lt: new Date(Date.now() - 24 * 60 * 60_000) } },
      });
    }
  } catch (err) {
    console.error("rate-limit: record failed", err);
  }
}

/** Forget a key's hits (e.g. after a successful sign-in). */
export async function clearHits(keys: string[]): Promise<void> {
  try {
    await prisma.rateLimitHit.deleteMany({ where: { key: { in: keys } } });
  } catch (err) {
    console.error("rate-limit: clear failed", err);
  }
}
