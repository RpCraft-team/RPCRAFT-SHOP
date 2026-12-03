import { NextRequest, NextResponse } from "next/server";
import { getShopEnv } from "@/lib/cloudflare/env";
import { getSessionUser } from "@/lib/cloudflare/session";
import { guardMutation } from "@/lib/cloudflare/api-guard";

export async function POST(request: NextRequest) {
  try {
    const token = request.cookies.get("rpcraft_session")?.value;
    const user = token ? await getSessionUser(token) : null;

    if (!user || !["owner", "seller"].includes(user.role)) {
      return NextResponse.json({ error: "Seller access required." }, { status: 403 });
    }

    const blocked = await guardMutation(request, `rp-ai-performance:${user.id}`, 10, 3600);
    if (blocked) return blocked;

    const env = await getShopEnv();
    const result = await env.DB.prepare(`
      SELECT name, version, status, download_count, created_at
      FROM products
      WHERE author_id = ?
      ORDER BY download_count DESC
      LIMIT 50
    `).bind(user.id).all<{
      name: string;
      version: string;
      status: string;
      download_count: number;
      created_at: string;
    }>();

    const products = result.results || [];
    const totals = products.reduce((acc, item) => {
      acc.downloads += Number(item.download_count || 0);
      acc[item.status as "approved" | "pending" | "rejected"] =
        (acc[item.status as "approved" | "pending" | "rejected"] || 0) + 1;
      return acc;
    }, { downloads: 0, approved: 0, pending: 0, rejected: 0 });

    const ai = await env.AI.run("@cf/zai-org/glm-4.7-flash", {
      messages: [
        {
          role: "system",
          content: "You are RP AI, an evidence-based Minecraft plugin marketplace growth analyst. Analyze only the supplied data. Never invent impressions, conversion rates, revenue, or trends that cannot be calculated. Explain data limitations and give practical recommendations for titles, descriptions, compatibility information, updates, and promotion. Reply in Persian."
        },
        {
          role: "user",
          content: `Analyze this creator's marketplace performance.

Actual aggregate statistics:
${JSON.stringify(totals)}

Plugin data:
${JSON.stringify(products)}

Provide:
1. Overall performance summary.
2. Best-performing plugins based on actual downloads.
3. Publication status overview.
4. Specific improvement recommendations.
5. Missing metrics that prevent stronger conclusions.`
        }
      ],
      max_completion_tokens: 1200,
      temperature: 0.3
    }) as { response?: string };

    if (!ai.response) {
      return NextResponse.json({ error: "Performance analysis returned no report." }, { status: 503 });
    }

    return NextResponse.json({
      report: ai.response,
      statistics: totals,
      analyzedPlugins: products.length
    });
  } catch {
    return NextResponse.json({ error: "Performance analysis is temporarily unavailable." }, { status: 503 });
  }
}
