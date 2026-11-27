import { createHmac } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_TTL_SECONDS,
  createAdminSessionToken,
  hasSameOrigin,
  isAdminConfigurationReady,
  isValidAdminRouteKey,
  matchesAdminPassword,
} from "@/lib/admin-auth";
import { createSupabaseAdminClient } from "@/lib/supabase-server";

export const runtime = "nodejs";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ key: string }> },
) {
  const { key } = await params;
  if (!isValidAdminRouteKey(key) || !isAdminConfigurationReady()) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
  if (!hasSameOrigin(request)) {
    return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || !("password" in body) || typeof body.password !== "string") {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const forwardedFor = request.headers.get("x-forwarded-for");
  const ipAddress =
    request.headers.get("x-real-ip")?.trim() ||
    forwardedFor?.split(",").at(-1)?.trim() ||
    "unknown";
  const rateKey = createHmac("sha256", process.env.ADMIN_SESSION_SECRET!)
    .update(ipAddress.slice(0, 100))
    .digest("hex");
  const supabase = createSupabaseAdminClient();
  const { data: allowed, error: rateLimitError } = await supabase.rpc(
    "consume_admin_login_attempt",
    { p_ip_hash: rateKey },
  );
  if (rateLimitError) {
    console.error("Admin login rate-limit check failed.", rateLimitError);
    return NextResponse.json({ error: "Admin login is temporarily unavailable." }, { status: 503 });
  }
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many login attempts. Try again later." },
      { status: 429, headers: { "Retry-After": "900" } },
    );
  }

  if (!matchesAdminPassword(body.password)) {
    return NextResponse.json({ error: "Incorrect password." }, { status: 401 });
  }

  const { error: resetError } = await supabase.rpc("clear_admin_login_attempts", {
    p_ip_hash: rateKey,
  });
  if (resetError) console.error("Failed to clear admin login attempts.", resetError);

  const response = NextResponse.json({ authenticated: true }, {
    headers: { "Cache-Control": "no-store" },
  });
  response.cookies.set(ADMIN_SESSION_COOKIE, createAdminSessionToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: ADMIN_SESSION_TTL_SECONDS,
  });
  return response;
}
