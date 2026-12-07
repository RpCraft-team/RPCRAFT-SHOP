import { guardMutation } from "@/lib/cloudflare/api-guard";
import { NextRequest, NextResponse } from "next/server";
import { getShopEnv } from "@/lib/cloudflare/env";
import { getSessionUser } from "@/lib/cloudflare/session";


export async function GET(request: NextRequest) {
  try {
    const token = request.cookies.get("rpcraft_session")?.value;
    const user = token ? await getSessionUser(token) : null;
    if (!user || !["owner", "seller", "admin"].includes(user.role))
      return NextResponse.json({ error: "Seller access required." }, { status: 403 });
    const env = await getShopEnv();
    const result = await env.DB.prepare(`
      SELECT id,name,description,price,is_free,version,minecraft_versions,
        platform,category,status,rejection_reason,created_at
      FROM products WHERE author_id = ? ORDER BY created_at DESC LIMIT 100
    `).bind(user.id).all<Record<string, any>>();
    const products = (result.results || []).map(product => ({
      ...product,
      is_free: Boolean(product.is_free),
      minecraft_versions: JSON.parse(String(product.minecraft_versions || "[]")),
      platform: JSON.parse(String(product.platform || "[]"))
    }));
    return NextResponse.json({ products });
  } catch {
    return NextResponse.json({ error: "Could not load your plugins." }, { status: 500 });
  }
}

export async function POST(request: NextRequest){
  const guard = await guardMutation(request, "api:post:seller:products", 30, 60);
  if (guard) return guard;

  try {
    const token = request.cookies.get("rpcraft_session")?.value;
    const user = token ? await getSessionUser(token) : null;

    if (!user || !["owner", "seller", "admin"].includes(user.role)) {
      return NextResponse.json({ error: "Seller access required." }, { status: 403 });
    }

    const rawBody: unknown = await request.json();
    const body = rawBody && typeof rawBody === "object" && !Array.isArray(rawBody) ? rawBody as Record<string, any> : {};
    const name = String(body.name ?? "").trim();
    const description = String(body.description ?? "").trim();
    const version = String(body.version ?? "").trim();
    const category = String(body.category ?? "Other").trim();
    const fileKey = String(body.fileKey ?? "").trim();
    const iconUrl = body.iconUrl ? String(body.iconUrl).trim() : null;
    const isFree = body.isFree === true;
    const price = isFree ? 0 : Number(body.price);
    const minecraftVersions = body.minecraftVersions;
    const platform = body.platform;

    if (!name || name.length > 100 || !description || description.length > 10000 ||
        !version || version.length > 40 || !category || category.length > 60 ||
        !fileKey || fileKey.length > 500 ||
        !Array.isArray(minecraftVersions) || !Array.isArray(platform) ||
        minecraftVersions.length > 30 || platform.length > 20 ||
        !minecraftVersions.every((v: unknown) => typeof v === "string" && v.length <= 30) ||
        !platform.every((v: unknown) => typeof v === "string" && v.length <= 40) ||
        !Number.isSafeInteger(price) || price < 0 || (!isFree && price === 0)) {
      return NextResponse.json({ error: "Invalid plugin details." }, { status: 400 });
    }

    const env = await getShopEnv();

    let tier: "standard" | "premium" | "premium_plus" = "standard";
    if (user.role !== "owner") {
      const account = await env.DB.prepare(`
        SELECT subscription_tier,
          CASE WHEN is_premium = 1 AND (premium_until IS NULL OR premium_until > CURRENT_TIMESTAMP)
          THEN 1 ELSE 0 END AS active_premium
        FROM profiles WHERE id = ?
      `).bind(user.id).first<{ subscription_tier: string; active_premium: number }>();

      if (account?.active_premium) {
        tier = account.subscription_tier === "premium_plus" ? "premium_plus" : "premium";
      }

      if (user.role === "admin" && tier === "standard") {
        return NextResponse.json({ error: "Plugin uploads require Premium or Premium+." }, { status: 403 });
      }

      if (!isFree && tier === "standard") {
        return NextResponse.json({ error: "Paid plugins require Premium or Premium+." }, { status: 403 });
      }

      const weeklyLimit = tier === "premium_plus" ? 15 : tier === "premium" ? 10 : 4;
      const uploads = await env.DB.prepare(`
        SELECT COUNT(*) AS total FROM products
        WHERE author_id = ? AND created_at >= datetime('now', '-7 days')
      `).bind(user.id).first<{ total: number }>();

      if (Number(uploads?.total ?? 0) >= weeklyLimit) {
        return NextResponse.json({
          error: `Your ${tier} plan allows ${weeklyLimit} plugin uploads per rolling 7 days.`
        }, { status: 429 });
      }
    }
    const id = crypto.randomUUID();
    const status = user.role === "owner" ? "approved" : "pending";

    await env.DB.prepare(`
      INSERT INTO products (
        id, author_id, name, description, price, is_free, version,
        minecraft_versions, platform, category, icon_key, file_key, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      id, user.id, name, description, price, Number(isFree), version,
      JSON.stringify(minecraftVersions), JSON.stringify(platform),
      category, iconUrl, fileKey, status
    ).run();

    await env.DB.batch([
      env.DB.prepare(`
        INSERT INTO audit_logs (id, actor_id, action, target_type, target_id)
        VALUES (?, ?, 'product_submitted', 'product', ?)
      `).bind(crypto.randomUUID(), user.id, id),
      ...(status === "pending" ? [env.DB.prepare(`
        INSERT INTO notifications (id, recipient_id, type, title, message, target_type, target_id)
        SELECT lower(hex(randomblob(16))), p.id, 'product_submitted',
          'پلاگین جدید برای بررسی', ?, 'product', ?
        FROM profiles p
        LEFT JOIN admin_permissions ap ON ap.admin_id = p.id
        WHERE p.role = 'owner'
           OR (p.role = 'admin' AND COALESCE(ap.can_review_products, 0) = 1)
      `).bind(`پلاگین «${name}» برای بررسی ارسال شده است.`, id)] : [])
    ]);

    return NextResponse.json({ success: true, productId: id, status }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Could not submit plugin." }, { status: 500 });
  }
}
