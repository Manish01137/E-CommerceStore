/** Google Analytics 4 id (G-XXXXXXX). Blank = no analytics code loads at all. */
export const GA_ID = process.env.NEXT_PUBLIC_GA_ID ?? "";

interface PurchaseItem {
  productId: string;
  name: string;
  scent: string;
  price: number;
  quantity: number;
}

/**
 * Report a paid order to GA4. Sends products and totals only — never the
 * customer's name, contact details or address. Swallows every error: this
 * runs right after a real payment and must not get in its way.
 */
export function trackPurchase(orderId: string, value: number, items: PurchaseItem[]): void {
  try {
    const gtag = (window as unknown as { gtag?: (...args: unknown[]) => void }).gtag;
    gtag?.("event", "purchase", {
      transaction_id: orderId,
      value,
      currency: "INR",
      items: items.map((i) => ({
        item_id: i.productId,
        item_name: i.name,
        item_variant: i.scent,
        price: i.price,
        quantity: i.quantity,
      })),
    });
  } catch {
    /* analytics is best-effort */
  }
}
