import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { isUuid } from "@/lib/format";
import { toProductDTO } from "@/lib/map";
import { DB_ENABLED, DEMO_MESSAGE } from "@/lib/demo";

/**
 * The signed-in customer's saved products.
 *   GET            → { ids, products } (products only with ?full=1)
 *   POST {productId}   → save
 *   DELETE ?productId= → remove
 * Guests get 401, which the storefront treats as "sign in to save".
 */
export async function GET(req: NextRequest) {
  if (!DB_ENABLED) return NextResponse.json({ error: DEMO_MESSAGE }, { status: 503 });
  const session = await getSession();
  if (!session) return NextResponse.json({ ids: [] }, { status: 401 });

  const full = req.nextUrl.searchParams.get("full") === "1";
  const items = await prisma.wishlistItem.findMany({
    where: { userId: session.userId },
    orderBy: { createdAt: "desc" },
    include: { product: full },
  });
  return NextResponse.json({
    ids: items.map((i) => i.productId),
    ...(full
      ? { products: items.flatMap((i) => (i.product && i.product.active ? [toProductDTO(i.product)] : [])) }
      : {}),
  });
}

const addSchema = z.object({ productId: z.string() });

export async function POST(req: NextRequest) {
  if (!DB_ENABLED) return NextResponse.json({ error: DEMO_MESSAGE }, { status: 503 });
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Please sign in to save favourites" }, { status: 401 });

  const parsed = addSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success || !isUuid(parsed.data.productId)) {
    return NextResponse.json({ error: "Unknown product" }, { status: 400 });
  }
  const product = await prisma.product.findFirst({
    where: { id: parsed.data.productId, active: true },
    select: { id: true },
  });
  if (!product) return NextResponse.json({ error: "Unknown product" }, { status: 404 });

  const count = await prisma.wishlistItem.count({ where: { userId: session.userId } });
  if (count >= 200) return NextResponse.json({ error: "Your wishlist is full" }, { status: 409 });

  await prisma.wishlistItem.upsert({
    where: { userId_productId: { userId: session.userId, productId: product.id } },
    create: { userId: session.userId, productId: product.id },
    update: {},
  });
  return NextResponse.json({ ok: true }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  if (!DB_ENABLED) return NextResponse.json({ error: DEMO_MESSAGE }, { status: 503 });
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const productId = req.nextUrl.searchParams.get("productId") ?? "";
  if (!isUuid(productId)) return NextResponse.json({ error: "Unknown product" }, { status: 400 });
  await prisma.wishlistItem.deleteMany({ where: { userId: session.userId, productId } });
  return NextResponse.json({ ok: true });
}
