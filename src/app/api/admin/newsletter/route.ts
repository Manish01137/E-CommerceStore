import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { isUuid } from "@/lib/format";
import { DB_ENABLED, DEMO_MESSAGE } from "@/lib/demo";

/**
 * Newsletter list for the admin panel.
 *   GET              → { subscribers }
 *   GET ?format=csv  → download for Mailchimp, Brevo, Gmail etc.
 *   DELETE ?id=      → remove someone who asked to be taken off
 */
export async function GET(req: NextRequest) {
  if (!DB_ENABLED) return NextResponse.json({ error: DEMO_MESSAGE }, { status: 503 });
  if ((await getSession())?.role !== "admin") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const subscribers = await prisma.newsletterSubscriber.findMany({ orderBy: { createdAt: "desc" } });

  if (req.nextUrl.searchParams.get("format") === "csv") {
    // Prefix cells that a spreadsheet would treat as a formula.
    const cell = (v: string) => `"${(/^[=+\-@]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;
    const csv = [
      "email,signed_up,source",
      ...subscribers.map((s) => [s.email, s.createdAt.toISOString().slice(0, 10), s.source].map(cell).join(",")),
    ].join("\r\n");
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="newsletter-subscribers-${new Date().toISOString().slice(0, 10)}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  return NextResponse.json({
    subscribers: subscribers.map((s) => ({
      _id: s.id,
      email: s.email,
      source: s.source,
      createdAt: s.createdAt.toISOString(),
    })),
  });
}

export async function DELETE(req: NextRequest) {
  if (!DB_ENABLED) return NextResponse.json({ error: DEMO_MESSAGE }, { status: 503 });
  if ((await getSession())?.role !== "admin") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = req.nextUrl.searchParams.get("id") ?? "";
  if (!isUuid(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await prisma.newsletterSubscriber.deleteMany({ where: { id } });
  return NextResponse.json({ ok: true });
}
