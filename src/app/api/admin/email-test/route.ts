import { NextResponse } from "next/server";
import type { Order, OrderItem } from "@/generated/prisma";
import { getSession } from "@/lib/auth";
import { addressList, emailFrom, isEmailConfigured, sendEmailDetailed } from "@/lib/email";
import { ownerAlert } from "@/lib/order-emails";

/**
 * Admin-only: send a sample "New order" email to the shop's alert address,
 * to check order emails work without placing a real order. Only ever sends
 * to ORDER_ALERT_EMAIL, so it can't be used to email anyone else.
 */
export async function GET() {
  if ((await getSession())?.role !== "admin") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({
    configured: isEmailConfigured(),
    from: emailFrom(),
    alertTo: addressList(process.env.ORDER_ALERT_EMAIL),
  });
}

export async function POST() {
  if ((await getSession())?.role !== "admin") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const to = addressList(process.env.ORDER_ALERT_EMAIL);
  if (to.length === 0) return NextResponse.json({ error: "ORDER_ALERT_EMAIL isn't set" }, { status: 400 });

  const now = new Date();
  const sample = {
    id: "00000000-0000-4000-8000-000000000000",
    orderNumber: "EA-TEST",
    subtotal: 500,
    shippingFee: 0,
    couponCode: "",
    discount: 0,
    total: 500,
    shipFullName: "Sample Customer",
    shipPhone: "9876543210",
    shipEmail: "customer@example.com",
    shipLine1: "This is a test email",
    shipLine2: "",
    shipCity: "Vadodara",
    shipState: "Gujarat",
    shipPincode: "390024",
    createdAt: now,
    items: [
      { id: "s1", orderId: "s", productId: "s", name: "Goat Milk Honey Soap", scent: "", price: 250, quantity: 2, image: "" },
    ],
  } as unknown as Order & { items: OrderItem[] };

  const msg = ownerAlert(sample);
  const result = await sendEmailDetailed({ to, ...msg, subject: `[Test] ${msg.subject}` });
  return NextResponse.json(result.ok ? { ok: true, to } : { error: result.error }, { status: result.ok ? 200 : 502 });
}
