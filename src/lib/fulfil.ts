import { prisma } from "@/lib/db";
import { createShipment } from "@/lib/shiprocket";
import { invalidate, TAGS } from "@/lib/cache";
import { sendOrderEmails } from "@/lib/order-emails";

/**
 * Runs after a successful payment: marks the order paid, adjusts stock and
 * popularity counters, creates the Shiprocket shipment and sends the order
 * emails.
 *
 * A payment can be reported twice — by the customer's browser
 * (/api/payment/verify) and by Razorpay's webhook — sometimes at the same
 * moment. The first step therefore *claims* the order with a conditional
 * update that only one caller can win; everyone else sees it already paid and
 * stops, so stock is never decremented twice and emails go out once.
 *
 * The claim and stock moves run in one transaction so a crash can't leave an
 * order paid with stock un-decremented (or vice versa). Shipment and emails
 * are deliberately outside it — a courier or email hiccup must not roll back
 * a payment we've already taken.
 *
 * Returns true if this call fulfilled the order, false if it was already paid.
 */
export async function fulfilPaidOrder(orderId: string, razorpayPaymentId?: string): Promise<boolean> {
  const order = await prisma.$transaction(async (tx) => {
    const claim = await tx.order.updateMany({
      where: { id: orderId, paymentStatus: { in: ["pending", "failed"] } },
      data: {
        paymentStatus: "paid",
        status: "processing",
        ...(razorpayPaymentId ? { razorpayPaymentId } : {}),
      },
    });
    if (claim.count === 0) return null;

    const o = await tx.order.findUnique({ where: { id: orderId }, include: { items: true } });
    if (!o) throw new Error(`Order ${orderId} not found`);

    for (const item of o.items) {
      await tx.product.update({
        where: { id: item.productId },
        data: {
          stock: { decrement: item.quantity },
          sold: { increment: item.quantity },
        },
      });
    }
    return o;
  });
  if (!order) return false;

  // Stock and bestseller order just changed — refresh the storefront.
  invalidate(TAGS.products);

  try {
    const shipment = await createShipment(order);
    if (shipment) {
      await prisma.order.update({
        where: { id: orderId },
        data: {
          shiprocketOrderId: shipment.orderId,
          shiprocketShipmentId: shipment.shipmentId,
          shiprocketAwbCode: shipment.awbCode,
          shiprocketCourier: shipment.courier,
          shiprocketTrackingUrl: shipment.trackingUrl,
          shiprocketStatus: shipment.status,
          status: "shipped",
        },
      });
    }
  } catch (err) {
    // The order is paid and saved; the shipment can be created by hand.
    console.error(`fulfil: shipment for order ${orderId} failed`, err);
  }

  await sendOrderEmails(order);
  return true;
}

export async function markPaymentFailed(orderId: string): Promise<void> {
  // Never downgrade an order that has been paid in the meantime.
  await prisma.order.updateMany({
    where: { id: orderId, paymentStatus: "pending" },
    data: { paymentStatus: "failed" },
  });
}
