import { z } from "zod";
import { COUPON_TYPES, normaliseCode } from "@/lib/coupons";

const optionalDate = z
  .string()
  .nullable()
  .optional()
  .transform((v, ctx) => {
    if (!v) return null;
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) {
      ctx.addIssue({ code: "custom", message: "Enter a valid date" });
      return z.NEVER;
    }
    return d;
  });

const optionalPositive = z.number().int().positive().nullable().optional().transform((v) => v ?? null);

/** Shared by create (POST) and edit (PUT). */
export const couponInput = z
  .object({
    code: z
      .string()
      .transform(normaliseCode)
      .pipe(z.string().regex(/^[A-Z0-9_-]{3,30}$/, "Code: 3–30 letters, numbers, - or _ (no spaces)")),
    description: z.string().max(200).optional().default(""),
    type: z.enum(COUPON_TYPES),
    value: z.number().int().positive("Discount must be more than 0"),
    minOrder: z.number().int().min(0).optional().default(0),
    maxDiscount: optionalPositive,
    startsAt: optionalDate,
    expiresAt: optionalDate,
    usageLimit: optionalPositive,
    oncePerCustomer: z.boolean().optional().default(true),
    active: z.boolean().optional().default(true),
  })
  .refine((c) => c.type !== "percent" || c.value <= 90, { message: "A percentage discount can be at most 90%" })
  .refine((c) => !c.startsAt || !c.expiresAt || c.startsAt < c.expiresAt, {
    message: "The end date must be after the start date",
  });

export type CouponInput = z.infer<typeof couponInput>;

export function couponData(c: CouponInput) {
  return {
    code: c.code,
    description: c.description.trim(),
    type: c.type,
    value: c.value,
    minOrder: c.minOrder,
    maxDiscount: c.type === "percent" ? c.maxDiscount : null,
    startsAt: c.startsAt,
    expiresAt: c.expiresAt,
    usageLimit: c.usageLimit,
    oncePerCustomer: c.oncePerCustomer,
    active: c.active,
  };
}
