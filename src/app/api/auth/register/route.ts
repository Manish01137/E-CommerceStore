import { NextResponse, type NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { signSession, setSessionCookie } from "@/lib/auth";
import { DB_ENABLED, DEMO_MESSAGE } from "@/lib/demo";
import { clientIp, isLimited, recordHit } from "@/lib/rate-limit";

const registerSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export async function POST(req: NextRequest) {
  if (!DB_ENABLED) {
    return NextResponse.json({ error: DEMO_MESSAGE }, { status: 503 });
  }

  const body = await req.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    );
  }

  // New accounts per network per hour — stops scripted mass sign-ups.
  const ipKey = `register:ip:${clientIp(req)}`;
  if (await isLimited([ipKey], 10, 60)) {
    return NextResponse.json(
      { error: "Too many accounts created from this network. Please try again later." },
      { status: 429 }
    );
  }
  await recordHit([ipKey]);

  const { name, password } = parsed.data;
  const email = parsed.data.email.toLowerCase().trim();

  // One round trip instead of findUnique-then-create: with high-latency DB
  // connections (see src/lib/db.ts), every extra query is real, felt delay.
  // The unique constraint on email already guarantees no duplicate can slip
  // through, so let Postgres reject it (P2002) instead of pre-checking.
  let user;
  try {
    user = await prisma.user.create({
      data: {
        name: name.trim(),
        email,
        passwordHash: await bcrypt.hash(password, 10),
        role: "customer",
      },
    });
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === "P2002") {
      return NextResponse.json(
        { error: "An account with this email already exists" },
        { status: 409 }
      );
    }
    throw err;
  }

  let token: string;
  try {
    token = await signSession({
      userId: user.id,
      name: user.name,
      email: user.email,
      role: "customer",
    });
  } catch (err) {
    console.error("auth: could not create session", err);
    return NextResponse.json(
      { error: "Sign-in is temporarily unavailable. Please try again shortly." },
      { status: 503 }
    );
  }
  await setSessionCookie(token);

  return NextResponse.json(
    { user: { name: user.name, email: user.email, role: user.role } },
    { status: 201 }
  );
}
