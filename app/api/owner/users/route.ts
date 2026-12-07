import { guardMutation } from "@/lib/cloudflare/api-guard";
import { NextRequest, NextResponse } from "next/server";
import { getShopEnv } from "@/lib/cloudflare/env";
import { getSessionUser } from "@/lib/cloudflare/session";


async function getOwner(request: NextRequest) {
  const token = request.cookies.get("rpcraft_session")?.value;
  const user = token ? await getSessionUser(token) : null;
  return user?.role === "owner" ? user : null;
}

export async function GET(request: NextRequest) {
  try {
    const owner = await getOwner(request);
    if (!owner) return NextResponse.json({ error: "Owner access required." }, { status: 403 });

    const env = await getShopEnv();
    const result = await env.DB.prepare(`
      SELECT p.id, p.username, p.phone, p.role, p.created_at, u.email,
        CASE WHEN p.is_premium = 1 AND (p.premium_until IS NULL OR p.premium_until > CURRENT_TIMESTAMP) THEN 1 ELSE 0 END AS is_premium,
        p.premium_until,
        (SELECT COUNT(*) FROM products WHERE author_id = p.id) AS product_count
      FROM profiles p
      JOIN users u ON u.id = p.id
      ORDER BY p.created_at DESC
      LIMIT 200
    `).all();

    return NextResponse.json({ users: result.results ?? [] });
  } catch {
    return NextResponse.json({ error: "Could not load users." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest){
  const guard = await guardMutation(request, "api:patch:owner:users", 60, 60);
  if (guard) return guard;

  try {
    const owner = await getOwner(request);
    if (!owner) return NextResponse.json({ error: "Owner access required." }, { status: 403 });

    const rawBody: unknown = await request.json();
    const body = rawBody && typeof rawBody === "object" && !Array.isArray(rawBody) ? rawBody as Record<string, unknown> : {};
    const userId = String(body.userId ?? "").trim();

    if (!userId || userId === owner.id) {
      return NextResponse.json({ error: "Invalid user." }, { status: 400 });
    }

    const env = await getShopEnv();
    const target = await env.DB.prepare(
      "SELECT id, role, is_premium, subscription_tier FROM profiles WHERE id = ?"
    ).bind(userId).first<{ id: string; role: string; is_premium: number; subscription_tier: string }>();

    if (!target || target.role === "owner") {
      return NextResponse.json({ error: "User not found or cannot be modified." }, { status: 404 });
    }

    const requestedTier = body.subscriptionTier ?? (typeof body.isPremium === "boolean" ? (body.isPremium ? "premium" : "standard") : null);
  if (requestedTier !== null) {
    const tier = String(requestedTier);
    if (!["standard", "premium", "premium_plus"].includes(tier)) {
      return NextResponse.json({ error: "Invalid subscription tier." }, { status: 400 });
    }
    const premium = tier === "standard" ? 0 : 1;
    await env.DB.batch([
      env.DB.prepare(`
        UPDATE profiles
        SET subscription_tier = ?, is_premium = ?,
            premium_until = CASE WHEN ? = 1 THEN datetime('now', '+30 days') ELSE NULL END,
            upgrade_animation_pending = CASE WHEN ? = 1 AND ? != subscription_tier THEN 1 ELSE upgrade_animation_pending END
        WHERE id = ?
      `).bind(tier, premium, premium, premium, tier, userId),
      env.DB.prepare(`
        INSERT INTO audit_logs (id, actor_id, action, target_type, target_id, details)
        VALUES (?, ?, 'user_subscription_changed', 'user', ?, ?)
      `).bind(
        crypto.randomUUID(), owner.id, userId,
        JSON.stringify({ from: target.subscription_tier || (target.is_premium ? "premium" : "standard"), to: tier, duration_days: premium ? 30 : 0 })
      )
    ]);
    return NextResponse.json({ success: true, userId, subscriptionTier: tier, isPremium: premium === 1, durationDays: premium ? 30 : 0 });
  }
  const role = String(body.role ?? "");
    if (!["user", "seller", "admin", "suspended"].includes(role)) {
      return NextResponse.json({ error: "Invalid role." }, { status: 400 });
    }

    const statements = [
      env.DB.prepare("UPDATE profiles SET role = ? WHERE id = ?").bind(role, userId),
      env.DB.prepare(`
        INSERT INTO audit_logs (id, actor_id, action, target_type, target_id, details)
        VALUES (?, ?, 'user_role_changed', 'user', ?, ?)
      `).bind(crypto.randomUUID(), owner.id, userId, JSON.stringify({ from: target.role, to: role }))
    ];
    if (role === "suspended") {
      statements.push(env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(userId));
    }
    await env.DB.batch(statements);

    return NextResponse.json({ success: true, userId, role });
  } catch {
    return NextResponse.json({ error: "Could not update user." }, { status: 500 });
  }
}
