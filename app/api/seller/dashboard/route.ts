import { NextRequest, NextResponse } from "next/server";
import { getShopEnv } from "@/lib/cloudflare/env";
import { getSessionUser } from "@/lib/cloudflare/session";

export async function GET(request: NextRequest) {
  try {
    const token = request.cookies.get("rpcraft_session")?.value;
    const user = token ? await getSessionUser(token) : null;

    if (!user || !["owner", "seller"].includes(user.role)) {
      return NextResponse.json({ error: "Seller access required." }, { status: 403 });
    }

    const env = await getShopEnv();
    const stats = await env.DB.prepare(`
      SELECT
        COUNT(*) AS total,
        COALESCE(SUM(download_count), 0) AS downloads,
        SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) AS approved,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
        SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) AS rejected
      FROM products
      WHERE author_id = ?
    `).bind(user.id).first();

    return NextResponse.json({ stats: stats || {
      total: 0, downloads: 0, approved: 0, pending: 0, rejected: 0
    }});
  } catch {
    return NextResponse.json({ error: "Could not load dashboard statistics." }, { status: 500 });
  }
}
