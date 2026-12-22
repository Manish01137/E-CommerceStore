import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { isUuid } from "@/lib/format";
import { DB_ENABLED, DEMO_MESSAGE } from "@/lib/demo";
import { toCouponDTO, usageByCode } from "@/lib/coupons";
import { couponInput, couponData } from "../schema";

type Params = { params: Promise<{ id: string }> };

export async function PUT(req: NextRequest, { params }: Params) {
  if (!DB_ENABLED) return NextResponse.json({ error: DEMO_MESSAGE }, { status: 503 });
  if ((await getSession())?.role !== "admin") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const parsed = couponInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid coupon" }, { status: 400 });
  }
  const existing = await prisma.coupon.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Past orders record the code as text: renaming a used coupon would detach
  // them from it (and reset its usage count), so the code is locked once used.
  const used = (await usageByCode([existing.code])).get(existing.code) ?? 0;
  if (used > 0 && parsed.data.code !== existing.code) {
    return NextResponse.json(
      { error: "This coupon has been used, so its code can't change. Create a new coupon instead." },
      { status: 409 }
    );
  }
  try {
    const coupon = await prisma.coupon.update({ where: { id }, data: couponData(parsed.data) });
    return NextResponse.json({ coupon: toCouponDTO(coupon, used) });
  } catch (err: unknown) {
    if ((err as { code?: string })?.code === "P2002") {
      return NextResponse.json({ error: "A coupon with this code already exists" }, { status: 409 });
    }
    throw err;
  }
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  if (!DB_ENABLED) return NextResponse.json({ error: DEMO_MESSAGE }, { status: 503 });
  if ((await getSession())?.role !== "admin") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const existing = await prisma.coupon.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const used = (await usageByCode([existing.code])).get(existing.code) ?? 0;
  if (used > 0) {
    return NextResponse.json(
      { error: "This coupon has been used on orders, so it can't be deleted. Switch it off instead." },
      { status: 409 }
    );
  }
  await prisma.coupon.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
