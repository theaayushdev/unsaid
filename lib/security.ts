import "server-only";
import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { db } from "./db";

const VISITOR_COOKIE = "unsaid_visitor";
const ADMIN_COOKIE = "unsaid_admin";
const ADMIN_HOURS = 8;
const MAX_BODY = 10_000;
const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;

/** An error whose message is safe to show to the visitor. */
export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

/** Keyed hash. The purpose keeps one kind of token from working as another. */
function sign(purpose: string, value: string): string {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is missing.");
  return createHmac("sha256", key).update(`${purpose}:${value}`).digest("hex");
}

function sameText(a: string, b: string): boolean {
  const left = Buffer.from(sign("compare", a));
  const right = Buffer.from(sign("compare", b));
  return timingSafeEqual(left, right);
}

// --- Requests ---------------------------------------------------------------

/** Wraps a route: blocks cross-site writes and never leaks internal errors. */
export function route<C>(handler: (req: Request, ctx: C) => Promise<unknown>) {
  return async (req: Request, ctx: C): Promise<Response> => {
    try {
      if (req.method !== "GET") requireSameOrigin(req);
      const result = await handler(req, ctx);
      return NextResponse.json(result ?? { ok: true }, {
        headers: { "Cache-Control": "no-store" },
      });
    } catch (error) {
      if (error instanceof ApiError) {
        return NextResponse.json({ error: error.message }, { status: error.status });
      }
      console.error(`${req.method} ${new URL(req.url).pathname} failed:`, error);
      return NextResponse.json(
        { error: "We can’t reach Unsaid right now. Please try again in a little while." },
        { status: 503 },
      );
    }
  };
}

function requireSameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== host) {
    throw new ApiError(403, "This request was blocked.");
  }
}

export async function readBody(req: Request): Promise<Record<string, unknown>> {
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) {
    throw new ApiError(413, "That is too long.");
  }
  const text = await req.text();
  if (text.length > MAX_BODY) throw new ApiError(413, "That is too long.");
  try {
    const body: unknown = JSON.parse(text);
    if (body && typeof body === "object" && !Array.isArray(body)) {
      return body as Record<string, unknown>;
    }
  } catch {}
  throw new ApiError(400, "That request wasn’t valid.");
}

export function isId(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

export function requireId(value: unknown): string {
  if (!isId(value)) throw new ApiError(404, "We couldn’t find that.");
  return value;
}

/** Throws when a database call failed. */
export function unwrap<T>(result: { data: T; error: unknown }): T {
  if (result.error) throw result.error;
  return result.data;
}

// --- Rate limits ------------------------------------------------------------

function clientIp(req: Request): string {
  // Vercel sets these itself, so visitors cannot forge them there.
  const forwarded =
    req.headers.get("x-vercel-forwarded-for") ??
    req.headers.get("x-real-ip") ??
    req.headers.get("x-forwarded-for") ??
    "unknown";
  const ip = forwarded.split(",")[0].trim();
  // One household usually holds a whole IPv6 /64.
  return ip.includes(":") && !ip.includes(".") ? ip.split(":").slice(0, 4).join(":") : ip;
}

/** Only a hash that changes daily is stored, never the address itself. */
export async function rateLimit(req: Request, action: string, limit: number, seconds: number) {
  const day = new Date().toISOString().slice(0, 10);
  const key = `${action}:${sign("rate", `${day}:${clientIp(req)}`).slice(0, 32)}`;
  const allowed = unwrap(
    await db().rpc("take_rate_limit", { p_key: key, p_limit: limit, p_seconds: seconds }),
  );
  if (!allowed) {
    throw new ApiError(429, "That’s a lot in a short time. Please take a breath and try again later.");
  }
}

/** Based on the address, not the cookie, so clearing cookies gives no extra reports. */
export const reporterId = (req: Request) => sign("reporter", clientIp(req));

// --- Anonymous visitors -----------------------------------------------------

export async function readVisitor(): Promise<string | null> {
  const id = (await cookies()).get(VISITOR_COOKIE)?.value;
  return isId(id) ? sign("visitor", id) : null;
}

export async function ensureVisitor(): Promise<string> {
  const existing = await readVisitor();
  if (existing) return existing;
  const id = randomUUID();
  (await cookies()).set(VISITOR_COOKIE, id, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365,
    path: "/",
  });
  return sign("visitor", id);
}

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** A random secret for the writer's private link. Only its hash is stored. */
export function newOwnerToken() {
  const token = randomBytes(24).toString("base64url");
  return { token, hash: hashToken(token) };
}

export async function requireOwner(id: string, token: unknown) {
  const row = unwrap(
    await db().from("feelings").select("owner_hash").eq("id", id).maybeSingle(),
  ) as { owner_hash: string | null } | null;
  if (!row) throw new ApiError(404, "This is no longer here.");
  if (typeof token !== "string" || !row.owner_hash || !sameText(hashToken(token), row.owner_hash)) {
    throw new ApiError(403, "This private link isn’t valid.");
  }
}

// --- Admin ------------------------------------------------------------------

function adminSignature(expires: string): string {
  // Includes the password, so changing it signs every admin out.
  return sign("admin", `${expires}:${process.env.ADMIN_PASSWORD}`);
}

export async function signInAdmin(password: unknown) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) throw new ApiError(503, "ADMIN_PASSWORD is not set on the server.");
  if (typeof password !== "string" || !sameText(password, expected)) {
    throw new ApiError(401, "That password isn’t right.");
  }
  const expires = String(Date.now() + ADMIN_HOURS * 3_600_000);
  (await cookies()).set(ADMIN_COOKIE, `${expires}.${adminSignature(expires)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: ADMIN_HOURS * 3600,
    path: "/",
  });
}

export async function signOutAdmin() {
  (await cookies()).delete(ADMIN_COOKIE);
}

export async function isAdmin(): Promise<boolean> {
  if (!process.env.ADMIN_PASSWORD) return false;
  const [expires, signature] = ((await cookies()).get(ADMIN_COOKIE)?.value ?? "").split(".");
  if (!expires || !signature || !(Number(expires) > Date.now())) return false;
  return sameText(signature, adminSignature(expires));
}

export async function requireAdmin() {
  if (!(await isAdmin())) throw new ApiError(401, "Please sign in again.");
}
