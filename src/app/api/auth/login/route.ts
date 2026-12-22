import { NextResponse, type NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { signSession, setSessionCookie } from "@/lib/auth";
import { DB_ENABLED, DEMO_MESSAGE } from "@/lib/demo";
import { clearHits, clientIp, isLimited, recordHit } from "@/lib/rate-limit";

// Failed attempts allowed per 15 minutes: per account, and per network (an
// office or family can share one IP, hence the higher number).
const WINDOW_MINUTES = 15;
const PER_EMAIL = 8;
const PER_IP = 25;

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export async function POST(req: NextRequest) {
  if (!DB_ENABLED) {
    return NextResponse.json({ error: DEMO_MESSAGE }, { status: 503 });
  }

  const body = await req.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    );
  }

  const email = parsed.data.email.toLowerCase().trim();
  const emailKey = `login:email:${email}`;
  const ipKey = `login:ip:${clientIp(req)}`;
  if (
    (await isLimited([emailKey], PER_EMAIL, WINDOW_MINUTES)) ||
    (await isLimited([ipKey], PER_IP, WINDOW_MINUTES))
  ) {
    return NextResponse.json(
      { error: "Too many sign-in attempts. Please wait 15 minutes and try again." },
      { status: 429 }
    );
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
    await recordHit([emailKey, ipKey]);
    return NextResponse.json({ error: "Incorrect email or password" }, { status: 401 });
  }
  await clearHits([emailKey]);

  let token: string;
  try {
    token = await signSession({
      userId: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    });
  } catch (err) {
    console.error("auth: could not create session", err);
    return NextResponse.json(
      { error: "Sign-in is temporarily unavailable. Please try again shortly." },
      { status: 503 }
    );
  }
  await setSessionCookie(token);

  return NextResponse.json({
    user: { name: user.name, email: user.email, role: user.role },
  });
}
