/**
 * Transactional email through Resend's HTTP API (https://resend.com).
 *
 *   RESEND_API_KEY     — API key; leave blank and no email is ever sent.
 *   EMAIL_FROM         — sender on a domain verified in Resend,
 *                        e.g. "Ethereal Artisan <orders@etherealartisan.co.in>".
 *   ORDER_ALERT_EMAIL  — where new-order alerts go (comma-separate several).
 *                        Customers' replies are directed here too.
 *
 * sendEmail never throws: it runs right after a real payment, and a mail
 * problem must not get in the way of the order.
 */

export interface EmailMessage {
  to: string[];
  subject: string;
  html: string;
  text: string;
  replyTo?: string[];
}

export function emailFrom(): string {
  return (process.env.EMAIL_FROM ?? "").trim();
}

export function isEmailConfigured(): boolean {
  return Boolean((process.env.RESEND_API_KEY ?? "").trim() && emailFrom());
}

/** Parse a comma-separated address list, dropping anything malformed. */
export function addressList(raw: string | undefined): string[] {
  return (raw ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => /^[^\s@<>,]+@[^\s@<>,]+\.[^\s@<>,]+$/.test(s));
}

export async function sendEmail(msg: EmailMessage): Promise<boolean> {
  return (await sendEmailDetailed(msg)).ok;
}

/** Like sendEmail, but says why a message wasn't sent (for the admin test). */
export async function sendEmailDetailed(msg: EmailMessage): Promise<{ ok: boolean; error?: string }> {
  if (!isEmailConfigured()) return { ok: false, error: "Email isn't set up (RESEND_API_KEY / EMAIL_FROM missing)" };
  if (msg.to.length === 0) return { ok: false, error: "No recipient address" };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY!.trim()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: emailFrom(),
        to: msg.to,
        subject: msg.subject,
        html: msg.html,
        text: msg.text,
        ...(msg.replyTo?.length ? { reply_to: msg.replyTo } : {}),
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      const body = await res.text();
      console.error(`email: "${msg.subject}" not sent: ${res.status} ${body}`);
      let reason = body;
      try {
        reason = (JSON.parse(body) as { message?: string }).message ?? body;
      } catch {
        /* not JSON */
      }
      return { ok: false, error: `Resend refused it (${res.status}): ${reason.slice(0, 200)}` };
    }
    return { ok: true };
  } catch (err) {
    console.error(`email: "${msg.subject}" not sent`, err);
    return { ok: false, error: "Couldn't reach Resend" };
  }
}
