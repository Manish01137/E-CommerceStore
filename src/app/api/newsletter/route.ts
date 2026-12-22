import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { DB_ENABLED, DEMO_MESSAGE } from "@/lib/demo";
import { clientIp, isLimited, recordHit } from "@/lib/rate-limit";

const schema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address").max(200),
  /** Hidden field real visitors never fill in; bots usually do. */
  company: z.string().optional(),
});

/**
 * Footer newsletter sign-up. Always answers the same way for a valid
 * address, new or already subscribed, so the form can't be used to check
 * who is on the list.
 */
export async function POST(req: NextRequest) {
  if (!DB_ENABLED) return NextResponse.json({ error: DEMO_MESSAGE }, { status: 503 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Enter a valid email address" }, { status: 400 });
  }
  if (parsed.data.company) return NextResponse.json({ ok: true });

  const ipKey = `newsletter:ip:${clientIp(req)}`;
  if (await isLimited([ipKey], 10, 60)) {
    return NextResponse.json({ error: "Too many sign-ups from this network. Please try again later." }, { status: 429 });
  }
  await recordHit([ipKey]);

  await prisma.newsletterSubscriber.upsert({
    where: { email: parsed.data.email },
    create: { email: parsed.data.email, source: "footer" },
    update: {},
  });
  return NextResponse.json({ ok: true });
}
