import type { Order, OrderItem } from "@/generated/prisma";
import { addressList, sendEmail } from "@/lib/email";
import { formatINR } from "@/lib/format";
import { SITE_NAME, SITE_URL } from "@/lib/site";

type PaidOrder = Order & { items: OrderItem[] };

const MOSS_DEEP = "#585c42";
const SAND_LIGHT = "#f4ede4";
const INK = "#2f2f2a";
const MUTED = "#6f6f66";

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function itemLabel(i: OrderItem): string {
  return i.scent ? `${i.name} (${i.scent})` : i.name;
}

function thumb(src: string): string {
  if (!src || /\.svg($|\?)/i.test(src)) return "";
  const abs = /^https?:\/\//.test(src) ? src : `${SITE_URL}${src}`;
  if (!abs.startsWith(SITE_URL)) return "";
  const path = abs.slice(SITE_URL.length);
  return `${SITE_URL}/.netlify/images?url=${encodeURIComponent(path)}&w=120&h=120&fit=cover&fm=jpg&q=70`;
}

function addressLines(o: PaidOrder): string[] {
  return [
    o.shipFullName,
    o.shipLine1,
    o.shipLine2,
    `${o.shipCity}, ${o.shipState} ${o.shipPincode}`,
  ].filter(Boolean);
}

function itemsTable(o: PaidOrder): string {
  const rows = o.items
    .map((i) => {
      const img = thumb(i.image);
      return `<tr>
  <td style="padding:10px 0;border-bottom:1px solid #e8e1d6;width:64px;vertical-align:top">${
    img ? `<img src="${esc(img)}" width="56" height="56" alt="" style="border-radius:8px;display:block">` : ""
  }</td>
  <td style="padding:10px 12px;border-bottom:1px solid #e8e1d6;vertical-align:top">${esc(itemLabel(i))}<br><span style="color:${MUTED};font-size:13px">Qty ${i.quantity} × ${formatINR(i.price)}</span></td>
  <td style="padding:10px 0;border-bottom:1px solid #e8e1d6;text-align:right;vertical-align:top;white-space:nowrap">${formatINR(i.price * i.quantity)}</td>
</tr>`;
    })
    .join("");
  const line = (label: string, value: string, bold = false) =>
    `<tr><td></td><td style="padding:6px 12px;${bold ? "font-weight:bold" : `color:${MUTED}`}">${label}</td><td style="padding:6px 0;text-align:right;${bold ? "font-weight:bold" : ""}">${value}</td></tr>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:15px">${rows}
${line("Subtotal", formatINR(o.subtotal))}
${o.discount ? line(`Coupon ${esc(o.couponCode)}`, `−${formatINR(o.discount)}`) : ""}
${line("Delivery", o.shippingFee ? formatINR(o.shippingFee) : "Free")}
${line("Total paid", formatINR(o.total), true)}
</table>`;
}

function layout(heading: string, body: string): string {
  return `<!DOCTYPE html><html><body style="margin:0;background:${SAND_LIGHT};font-family:Helvetica,Arial,sans-serif;color:${INK}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px">
<tr><td align="center" style="padding:28px 28px 8px"><img src="${SITE_URL}/brand/logo-compact.png" height="44" alt="${SITE_NAME}" style="display:block;height:44px"></td></tr>
<tr><td style="padding:12px 28px 28px;line-height:1.55">
<h1 style="font-family:Georgia,serif;font-weight:normal;color:${MOSS_DEEP};font-size:24px;margin:8px 0 16px">${heading}</h1>
${body}
</td></tr></table>
<p style="color:${MUTED};font-size:12px;margin:16px 0">${SITE_NAME} · <a href="${SITE_URL}" style="color:${MUTED}">${SITE_URL.replace(/^https?:\/\//, "")}</a></p>
</td></tr></table></body></html>`;
}

function textItems(o: PaidOrder): string {
  return [
    ...o.items.map((i) => `- ${itemLabel(i)} × ${i.quantity}: ${formatINR(i.price * i.quantity)}`),
    `Subtotal: ${formatINR(o.subtotal)}`,
    ...(o.discount ? [`Coupon ${o.couponCode}: -${formatINR(o.discount)}`] : []),
    `Delivery: ${o.shippingFee ? formatINR(o.shippingFee) : "Free"}`,
    `Total paid: ${formatINR(o.total)}`,
  ].join("\n");
}

export function customerConfirmation(o: PaidOrder) {
  const first = o.shipFullName.trim().split(/\s+/)[0] || "there";
  const link = `${SITE_URL}/account/orders/${o.id}`;
  const html = layout(
    "Thank you for your order",
    `<p style="margin:0 0 16px">Hi ${esc(first)}, we've received your payment and your order is being prepared.</p>
<p style="margin:0 0 20px;background:${SAND_LIGHT};border-radius:10px;padding:12px 14px">Order number <strong>${esc(o.orderNumber)}</strong></p>
${itemsTable(o)}
<h2 style="font-size:15px;margin:24px 0 6px">Delivering to</h2>
<p style="margin:0;color:${MUTED}">${addressLines(o).map(esc).join("<br>")}<br>Phone ${esc(o.shipPhone)}</p>
<p style="margin:28px 0 8px"><a href="${link}" style="background:${MOSS_DEEP};color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:999px;display:inline-block">View your order</a></p>
<p style="margin:16px 0 0;color:${MUTED};font-size:13px">You can follow your delivery from the same page once it ships. Questions? Just reply to this email.</p>`
  );
  const text = `Hi ${first}, we've received your payment and your order is being prepared.

Order number: ${o.orderNumber}

${textItems(o)}

Delivering to:
${addressLines(o).join("\n")}
Phone ${o.shipPhone}

View your order: ${link}

Questions? Just reply to this email.
${SITE_NAME}`;
  return { subject: `Order confirmed: ${o.orderNumber}`, html, text };
}

export function ownerAlert(o: PaidOrder) {
  const link = `${SITE_URL}/admin/orders`;
  const units = o.items.reduce((n, i) => n + i.quantity, 0);
  const html = layout(
    `New order: ${formatINR(o.total)}`,
    `<p style="margin:0 0 20px;background:${SAND_LIGHT};border-radius:10px;padding:12px 14px">Order <strong>${esc(o.orderNumber)}</strong> · ${units} item${units === 1 ? "" : "s"} · paid online</p>
${itemsTable(o)}
<h2 style="font-size:15px;margin:24px 0 6px">Customer</h2>
<p style="margin:0;color:${MUTED}">${addressLines(o).map(esc).join("<br>")}<br>Phone ${esc(o.shipPhone)}<br>${esc(o.shipEmail)}</p>
<p style="margin:28px 0 0"><a href="${link}" style="background:${MOSS_DEEP};color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:999px;display:inline-block">Open orders</a></p>`
  );
  const text = `New order ${o.orderNumber}: ${formatINR(o.total)}, paid online.

${textItems(o)}

Customer:
${addressLines(o).join("\n")}
Phone ${o.shipPhone}
${o.shipEmail}

Open orders: ${link}`;
  return { subject: `New order ${o.orderNumber}: ${formatINR(o.total)}`, html, text };
}

/** Send the customer's confirmation and the shop's alert. Never throws. */
export async function sendOrderEmails(o: PaidOrder): Promise<void> {
  const shop = addressList(process.env.ORDER_ALERT_EMAIL);
  const customer = addressList(o.shipEmail);
  const c = customerConfirmation(o);
  const a = ownerAlert(o);
  await Promise.allSettled([
    sendEmail({ to: customer, ...c, replyTo: shop }),
    sendEmail({ to: shop, ...a, replyTo: customer }),
  ]);
}
