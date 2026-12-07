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
    const profile = await env.DB.prepare(`
      SELECT username, username_changed_at,
        CASE WHEN username_changed_at IS NOT NULL
          AND datetime(username_changed_at, '+10 days') > CURRENT_TIMESTAMP
        THEN 1 ELSE 0 END AS username_locked,
        datetime(username_changed_at, '+10 days') AS username_change_available_at
      FROM profiles WHERE id = ?
    `).bind(user.id).first<{
      username: string;
      username_changed_at: string | null;
      username_locked: number;
      username_change_available_at: string | null;
    }>();

    if (!profile) {
      return NextResponse.json({ error: "Profile not found." }, { status: 404 });
    }

    const usernameChanged = profile.username !== username;

    if (user.role === "owner" && username !== "RpCraft") {
      return NextResponse.json({ error: "The Owner username is permanently reserved as RpCraft." }, { status: 403 });
    }

    if (usernameChanged && user.role !== "owner" && profile.username_locked) {
      return NextResponse.json({
        error: "You can change your username once every 10 days.",
        usernameChangeAvailableAt: profile.username_change_available_at
      }, { status: 429 });
    }

    const existing = await env.DB.prepare(
      "SELECT id FROM profiles WHERE (username = ? COLLATE NOCASE OR phone = ?) AND id != ? LIMIT 1"
    ).bind(username, phone, user.id).first();

    if (existing) {
      return NextResponse.json({ error: "Username or phone number is already in use." }, { status: 409 });
    }

    if (username.toLowerCase() === "rpcraft" && user.role !== "owner") {
      return NextResponse.json({ error: "This username is reserved." }, { status: 403 });
    }

    await env.DB.prepare(`
      UPDATE profiles
      SET username = ?, phone = ?,
          username_changed_at = CASE WHEN username != ? THEN CURRENT_TIMESTAMP ELSE username_changed_at END
      WHERE id = ?
    `).bind(username, phone, username, user.id).run();
    return NextResponse.json({ success: true, username, phone });
  } catch {
    return NextResponse.json({ error: "Could not update profile." }, { status: 500 });
  }
}
