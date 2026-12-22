import type { Coupon } from "@/generated/prisma";
import { prisma } from "@/lib/db";
import { formatINR } from "@/lib/format";

export const COUPON_TYPES = ["percent", "flat"] as const;
export type CouponType = (typeof COUPON_TYPES)[number];

export interface CouponDTO {
  _id: string;
  code: string;
  description: string;
  type: CouponType;
  value: number;
  minOrder: number;
  maxDiscount: number | null;
  startsAt: string | null;
  expiresAt: string | null;
  usageLimit: number | null;
  oncePerCustomer: boolean;
  active: boolean;
  /** Paid orders that used this code. */
  used: number;
  createdAt: string;
}

export function normaliseCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, "");
}

export function toCouponDTO(c: Coupon, used: number): CouponDTO {
  return {
    _id: c.id,
    code: c.code,
    description: c.description,
    type: c.type === "flat" ? "flat" : "percent",
    value: c.value,
    minOrder: c.minOrder,
    maxDiscount: c.maxDiscount,
    startsAt: c.startsAt?.toISOString() ?? null,
    expiresAt: c.expiresAt?.toISOString() ?? null,
    usageLimit: c.usageLimit,
    oncePerCustomer: c.oncePerCustomer,
    active: c.active,
    used,
    createdAt: c.createdAt.toISOString(),
  };
}

/** Paid-order counts per code, for the admin list. */
export async function usageByCode(codes: string[]): Promise<Map<string, number>> {
  if (codes.length === 0) return new Map();
  const rows = await prisma.order.groupBy({
    by: ["couponCode"],
    where: { couponCode: { in: codes }, paymentStatus: "paid" },
    _count: { _all: true },
  });
  return new Map(rows.map((r) => [r.couponCode, r._count._all]));
}

/** Rupees a coupon takes off this subtotal, before any eligibility checks. */
export function discountFor(c: Pick<Coupon, "type" | "value" | "maxDiscount">, subtotal: number): number {
  let off = c.type === "flat" ? c.value : Math.floor((subtotal * c.value) / 100);
  if (c.type !== "flat" && c.maxDiscount != null) off = Math.min(off, c.maxDiscount);
  // Never free: Razorpay can't take a ₹0 payment, and goods always cost something.
  return Math.max(0, Math.min(off, subtotal - 1));
}

export type CouponResult =
  | { ok: true; code: string; discount: number; description: string }
  | { ok: false; error: string };

/**
 * Check a code against a cart subtotal for this customer. The single source
 * of truth: used for the checkout preview and again when the order is
 * created, so a discount shown is always a discount charged.
 */
export async function evaluateCoupon(rawCode: string, subtotal: number, userId: string): Promise<CouponResult> {
  const code = normaliseCode(rawCode);
  if (!code) return { ok: false, error: "Enter a coupon code" };

  const c = await prisma.coupon.findUnique({ where: { code } });
  const now = new Date();
  if (!c || !c.active) return { ok: false, error: "This coupon code isn't valid" };
  if (c.startsAt && c.startsAt > now) return { ok: false, error: "This coupon isn't active yet" };
  if (c.expiresAt && c.expiresAt < now) return { ok: false, error: "This coupon has expired" };
  if (subtotal < c.minOrder) {
    return { ok: false, error: `Add ${formatINR(c.minOrder - subtotal)} more to use this coupon (minimum order ${formatINR(c.minOrder)})` };
  }

  if (c.usageLimit != null || c.oncePerCustomer) {
    const [total, mine] = await Promise.all([
      c.usageLimit != null
        ? prisma.order.count({ where: { couponCode: code, paymentStatus: "paid" } })
        : Promise.resolve(0),
      c.oncePerCustomer
        ? prisma.order.count({ where: { couponCode: code, paymentStatus: "paid", userId } })
        : Promise.resolve(0),
    ]);
    if (c.usageLimit != null && total >= c.usageLimit) return { ok: false, error: "This coupon has been fully used" };
    if (mine > 0) return { ok: false, error: "You've already used this coupon" };
  }

  const discount = discountFor(c, subtotal);
  if (discount <= 0) return { ok: false, error: "This coupon doesn't apply to this order" };
  return { ok: true, code, discount, description: c.description };
}
