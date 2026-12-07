import { NextRequest, NextResponse } from "next/server";
import { guardMutation } from "@/lib/cloudflare/api-guard";
import { getShopEnv } from "@/lib/cloudflare/env";
import { getSessionUser } from "@/lib/cloudflare/session";

export async function PUT(request: NextRequest) {
  const guard = await guardMutation(request, "api:put:profile:update", 5, 3600);
  if (guard) return guard;

  try {
    const token = request.cookies.get("rpcraft_session")?.value;
    const user = token ? await getSessionUser(token) : null;
    if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

    const rawBody: unknown = await request.json();
    const body = rawBody && typeof rawBody === "object" && !Array.isArray(rawBody) ? rawBody as Record<string, unknown> : {};
    const username = String(body.username ?? "").trim();
    const phone = String(body.phone ?? "").trim();

    if (username.length < 3 || username.length > 24 || !/^[a-zA-Z0-9]+$/.test(username)) {
      return NextResponse.json({ error: "Username must contain only English letters and numbers (3–24 characters)." }, { status: 400 });
    }
    if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
      return NextResponse.json({ error: "Enter a valid phone number with country code." }, { status: 400 });
    }

    const env = await getShopEnv();
    const existing = await env.DB.prepare(
      "SELECT id FROM profiles WHERE (username = ? COLLATE NOCASE OR phone = ?) AND id != ? LIMIT 1"
    ).bind(username, phone, user.id).first();

    if (existing) {
      return NextResponse.json({ error: "Username or phone number is already in use." }, { status: 409 });
    }

    if (username.toLowerCase() === "rpcraft" && user.role !== "owner") {
      return NextResponse.json({ error: "This username is reserved." }, { status: 403 });
    }

    await env.DB.prepare(
      "UPDATE profiles SET username = ?, phone = ? WHERE id = ?"
    ).bind(username, phone, user.id).run();

    return NextResponse.json({ success: true, username, phone });
  } catch {
    return NextResponse.json({ error: "Could not update profile." }, { status: 500 });
  }
}
