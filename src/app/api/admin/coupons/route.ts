import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { DB_ENABLED, DEMO_MESSAGE } from "@/lib/demo";
import { toCouponDTO, usageByCode } from "@/lib/coupons";
import { couponInput, couponData } from "./schema";

async function requireAdmin() {
  const session = await getSession();
  return session?.role === "admin";
}

export async function GET() {
  if (!DB_ENABLED) return NextResponse.json({ error: DEMO_MESSAGE }, { status: 503 });
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const coupons = await prisma.coupon.findMany({ orderBy: { createdAt: "desc" } });
  const used = await usageByCode(coupons.map((c) => c.code));
  return NextResponse.json({ coupons: coupons.map((c) => toCouponDTO(c, used.get(c.code) ?? 0)) });
}

export async function POST(req: NextRequest) {
  if (!DB_ENABLED) return NextResponse.json({ error: DEMO_MESSAGE }, { status: 503 });
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = couponInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid coupon" }, { status: 400 });
  }
  try {
    const coupon = await prisma.coupon.create({ data: couponData(parsed.data) });
    return NextResponse.json({ coupon: toCouponDTO(coupon, 0) }, { status: 201 });
  } catch (err: unknown) {
    if ((err as { code?: string })?.code === "P2002") {
      return NextResponse.json({ error: "A coupon with this code already exists" }, { status: 409 });
    }
    throw err;
  }
}
