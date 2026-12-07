import { NextRequest, NextResponse } from "next/server";
import { guardMutation } from "@/lib/cloudflare/api-guard";
import { getShopEnv } from "@/lib/cloudflare/env";
import { getSessionUser } from "@/lib/cloudflare/session";

export async function POST(request: NextRequest) {
  const guard = await guardMutation(request, "api:post:profile:upgrade-animation", 5, 60);
  if (guard) return guard;

  try {
    const token = request.cookies.get("rpcraft_session")?.value;
    const user = token ? await getSessionUser(token) : null;
    if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

    const env = await getShopEnv();
    const pending = await env.DB.prepare(`
      UPDATE profiles
      SET upgrade_animation_pending = 0
      WHERE id = ? AND upgrade_animation_pending = 1
        AND role != 'owner'
      RETURNING subscription_tier
    `).bind(user.id).first<{ subscription_tier: string }>();

    if (!pending) return NextResponse.json({ pending: false });

    return NextResponse.json({
      pending: true,
      tier: pending.subscription_tier
    });
  } catch {
    return NextResponse.json({ error: "Could not check upgrade animation." }, { status: 500 });
  }
}
