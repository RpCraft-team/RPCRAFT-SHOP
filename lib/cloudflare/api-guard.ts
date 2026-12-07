import { NextRequest, NextResponse } from "next/server";
import { getShopEnv } from "@/lib/cloudflare/env";
import { checkRateLimit } from "@/lib/cloudflare/rate-limit";
import { getSessionUser } from "@/lib/cloudflare/session";

export async function guardMutation(
  request: NextRequest,
  scope: string,
  maxRequests = 30,
  windowSeconds = 60
): Promise<NextResponse | null> {
  const origin = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");

  if (
    (origin && new URL(origin).origin !== request.nextUrl.origin) ||
    fetchSite === "cross-site"
  ) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const env = await getShopEnv();

  const maintenance = await env.DB.prepare(
    "SELECT value FROM site_settings WHERE key = 'maintenance_mode' LIMIT 1"
  ).first<{ value: string }>();

  let maintenanceEnabled = false;
  try {
    maintenanceEnabled = JSON.parse(maintenance?.value ?? "false") === true;
  } catch {
    maintenanceEnabled = false;
  }

  if (maintenanceEnabled) {
    const token = request.cookies.get("rpcraft_session")?.value;
    const user = token ? await getSessionUser(token) : null;
    if (user?.role !== "owner" && user?.role !== "admin") {
      return NextResponse.json(
        { error: "The store is temporarily under maintenance." },
        { status: 503, headers: { "Retry-After": "300" } }
      );
    }
  }

  const rate = await checkRateLimit(request, env, scope, maxRequests, windowSeconds);

  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please try again later." },
      { status: 429, headers: { "Retry-After": String(windowSeconds) } }
    );
  }

  return null;
}
