import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { verifyWebhookSignature } from "@/lib/razorpay";
import { fulfilPaidOrder } from "@/lib/fulfil";
import { DB_ENABLED } from "@/lib/demo";

/**
 * Razorpay webhook: Razorpay's own servers report each successful payment
 * here. It completes orders whose customer paid but never got back to the
 * site (closed the tab, lost signal, bank page timed out), which the
 * browser-side /api/payment/verify alone would leave "pending" forever.
 *
 * Set up in Razorpay Dashboard → Accounts & Settings → Webhooks:
 *   URL:    https://etherealartisan.co.in/api/payment/webhook
 *   Secret: the same value as RAZORPAY_WEBHOOK_SECRET
 *   Events: order.paid, payment.captured
 *
 * Responses: 400 for a bad signature, 500 when something failed and Razorpay
 * should retry, 200 for everything else (including events we ignore), so
 * Razorpay doesn't keep resending them.
 */

const HANDLED = new Set(["order.paid", "payment.captured"]);

interface PaymentEntity {
  id?: string;
  order_id?: string;
  amount?: number;
  currency?: string;
  status?: string;
}

export async function POST(req: NextRequest) {
  const secret = (process.env.RAZORPAY_WEBHOOK_SECRET ?? "").trim();
  if (!secret || !DB_ENABLED) {
    return NextResponse.json({ error: "Webhook not configured" }, { status: 503 });
  }

  const raw = await req.text();
  if (!verifyWebhookSignature(raw, req.headers.get("x-razorpay-signature") ?? "", secret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  let event: { event?: string; payload?: { payment?: { entity?: PaymentEntity } } };
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (!event.event || !HANDLED.has(event.event)) {
    return NextResponse.json({ ok: true, ignored: event.event ?? "unknown" });
  }

  const payment = event.payload?.payment?.entity;
  if (!payment?.order_id || !payment.id || payment.status !== "captured") {
    return NextResponse.json({ ok: true, ignored: "payment not captured" });
  }

  try {
    const order = await prisma.order.findFirst({
      where: { razorpayOrderId: payment.order_id },
      select: { id: true, orderNumber: true, total: true, paymentStatus: true },
    });
    if (!order) {
      // Not ours (e.g. a payment link made in the dashboard) — nothing to do.
      return NextResponse.json({ ok: true, ignored: "unknown order" });
    }
    if (order.paymentStatus === "paid") {
      return NextResponse.json({ ok: true, orderNumber: order.orderNumber, already: true });
    }
    if (payment.currency !== "INR" || payment.amount !== Math.round(order.total * 100)) {
      console.error(
        `webhook: amount mismatch on ${order.orderNumber}: got ${payment.amount} ${payment.currency}, expected ${Math.round(order.total * 100)} INR`
      );
      return NextResponse.json({ ok: true, ignored: "amount mismatch" });
    }

    const fulfilled = await fulfilPaidOrder(order.id, payment.id);
    return NextResponse.json({ ok: true, orderNumber: order.orderNumber, already: !fulfilled });
  } catch (err) {
    console.error(`webhook: failed for Razorpay order ${payment.order_id}`, err);
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
}
