import { NextRequest, NextResponse } from "next/server";
import { getShopEnv } from "@/lib/cloudflare/env";
import { blockDuringMaintenance } from "@/lib/cloudflare/maintenance";

export async function GET(request: NextRequest) {
  const blocked = await blockDuringMaintenance(request);
  if (blocked) return blocked;
  try {
    const env = await getShopEnv();
    const params = request.nextUrl.searchParams;
    const search = (params.get("q") ?? "").trim().slice(0, 60);
    const page = Math.max(1, Number(params.get("page") ?? 1) || 1);
    const limit = Math.min(30, Math.max(1, Number(params.get("limit") ?? 10) || 10));
    const offset = (page - 1) * limit;

    const conditions = ["1 = 1"];
    const values: string[] = [];

    if (search) {
      conditions.push("p.username LIKE ?");
      values.push(`%${search}%`);
    }

    const where = conditions.join(" AND ");

    const [countResult, usersResult] = await Promise.all([
      env.DB.prepare(`
        SELECT COUNT(*) AS total
        FROM profiles p
        WHERE ${where}
      `).bind(...values).first<{ total: number }>(),

      env.DB.prepare(`
        SELECT
          CASE WHEN p.role = 'owner' THEN 'RpCraft' ELSE p.username END AS username,
          p.role,
          CASE WHEN p.is_premium = 1 AND (p.premium_until IS NULL OR p.premium_until > CURRENT_TIMESTAMP) THEN 1 ELSE 0 END AS is_premium,
          COUNT(pr.id) AS plugin_count,
          COALESCE(SUM(pr.download_count), 0) AS total_downloads
        FROM profiles p
        LEFT JOIN products pr
          ON pr.author_id = p.id AND pr.status = 'approved'
        WHERE ${where}
        GROUP BY p.id
        ORDER BY
          CASE WHEN p.role = 'owner' THEN 0 ELSE 1 END,
          p.username COLLATE NOCASE ASC
        LIMIT ? OFFSET ?
      `).bind(...values, limit, offset).all()
    ]);

    const total = Number(countResult?.total ?? 0);

    return NextResponse.json({
      users: usersResult.results ?? [],
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch {
    return NextResponse.json(
      { error: "Could not load users." },
      { status: 500 }
    );
  }
}
