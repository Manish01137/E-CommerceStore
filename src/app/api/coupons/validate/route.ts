import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { evaluateCoupon } from "@/lib/coupons";
import { DB_ENABLED, DEMO_MESSAGE } from "@/lib/demo";
import { clientIp, isLimited, recordHit } from "@/lib/rate-limit";

const schema = z.object({
  code: z.string().max(40),
  subtotal: z.number().int().min(0).max(10_000_000),
});

/**
 * Checkout preview: is this code good for this cart? Only a preview — the
 * order route re-checks the code against the real, server-priced cart.
 */
export async function POST(req: NextRequest) {
  if (!DB_ENABLED) return NextResponse.json({ error: DEMO_MESSAGE }, { status: 503 });
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Please sign in to use a coupon" }, { status: 401 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter a coupon code" }, { status: 400 });

  // Stop anyone guessing codes by brute force.
  const keys = [`coupon:user:${session.userId}`, `coupon:ip:${clientIp(req)}`];
  if (await isLimited(keys, 15, 15)) {
    return NextResponse.json({ error: "Too many attempts. Please try again in a few minutes." }, { status: 429 });
  }

  const result = await evaluateCoupon(parsed.data.code, parsed.data.subtotal, session.userId);
  if (!result.ok) {
    await recordHit(keys);
    return NextResponse.json({ error: result.error }, { status: 400 });
  }
  return NextResponse.json({ code: result.code, discount: result.discount, description: result.description });
}
