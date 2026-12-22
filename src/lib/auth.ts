import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

/**
 * The key every session cookie is signed with. In production it MUST come
 * from JWT_SECRET: the development fallback below is public (it's in this
 * file), so a site running on it would accept a forged admin cookie from
 * anyone. Without the variable, production refuses to sign or accept any
 * session (sign-in fails loudly) rather than run insecurely.
 */
const DEV_FALLBACK = "dev-only-secret-change-me";

function secretKey(): Uint8Array {
  const secret = (process.env.JWT_SECRET ?? "").trim();
  if (secret) return new TextEncoder().encode(secret);
  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET is not set: refusing to sign or verify sessions with the public fallback key");
  }
  return new TextEncoder().encode(DEV_FALLBACK);
}

export const SESSION_COOKIE = "tb_session";

export interface SessionPayload {
  userId: string;
  name: string;
  email: string;
  role: "customer" | "admin";
  [key: string]: unknown;
}

export async function signSession(payload: SessionPayload): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secretKey());
}

export async function verifySession(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify<SessionPayload>(token, secretKey());
    return payload;
  } catch {
    return null;
  }
}

/** Read + verify the session from the request cookies (server-side). */
export async function getSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySession(token);
}

export async function setSessionCookie(token: string) {
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 7,
    path: "/",
  });
}

export async function clearSessionCookie() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}
