import { NextRequest, NextResponse } from "next/server";
import { getShopEnv } from "@/lib/cloudflare/env";
import { getSessionUser } from "@/lib/cloudflare/session";
import { guardMutation } from "@/lib/cloudflare/api-guard";

const MODEL = "@cf/black-forest-labs/flux-1-schnell";

export async function POST(request: NextRequest) {
  try {
    const token = request.cookies.get("rpcraft_session")?.value;
    const user = token ? await getSessionUser(token) : null;

    if (!user) {
      return NextResponse.json(
        { error: "Please sign in to generate images." },
        { status: 401 }
      );
    }

    const blocked = await guardMutation(request, `rp-ai-image:${user.id}`, 5, 3600);
    if (blocked) return blocked;

    const body = await request.json() as { prompt?: string };
    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";

    if (!prompt || prompt.length > 1000) {
      return NextResponse.json(
        { error: "Prompt must contain 1 to 1000 characters." },
        { status: 400 }
      );
    }

    const env = await getShopEnv();
    const account = await env.DB.prepare(`
      SELECT subscription_tier,
        CASE WHEN is_premium = 1 AND (premium_until IS NULL OR premium_until > CURRENT_TIMESTAMP)
        THEN 1 ELSE 0 END AS active_premium
      FROM profiles WHERE id = ?
    `).bind(user.id).first<{ subscription_tier: string; active_premium: number }>();
    const tier = account?.active_premium
      ? (account.subscription_tier === "premium_plus" ? "premium_plus" : "premium")
      : "standard";
    if (user.role === "admin" && tier === "standard") {
      return NextResponse.json({ error: "AI access requires Premium or Premium+." }, { status: 403 });
    }
    const unlimited = user.role === "owner";
    const dailyLimit = tier === "premium_plus" ? 200 : tier === "premium" ? 30 : 2;
    let remainingImages: number | null = null;
    if (!unlimited) {
      const today = new Date().toISOString().slice(0, 10);
      const quota = await env.DB.prepare(`
        INSERT INTO ai_image_limits (user_id, image_date, image_count, updated_at)
        VALUES (?, ?, 1, CURRENT_TIMESTAMP)
        ON CONFLICT(user_id) DO UPDATE SET
          image_count = CASE WHEN ai_image_limits.image_date = excluded.image_date
            THEN ai_image_limits.image_count + 1 ELSE 1 END,
          image_date = excluded.image_date,
          updated_at = CURRENT_TIMESTAMP
        WHERE ai_image_limits.image_date <> excluded.image_date
          OR ai_image_limits.image_count < ?
        RETURNING image_count
      `).bind(user.id, today, dailyLimit).first<{ image_count: number }>();
      if (!quota) {
        return NextResponse.json({
          error: `You have reached your daily limit of ${dailyLimit} images. Upgrade your subscription for a higher limit.`
        }, { status: 429 });
      }
      remainingImages = Math.max(0, dailyLimit - quota.image_count);
    }

    const promptResult = await env.AI.run("@cf/zai-org/glm-4.7-flash", {
      messages: [
        {
          role: "system",
          content: `You are the professional art director and prompt engineer for RPCRAFT SHOP.
Transform the user's image request into one detailed, production-ready English prompt for FLUX image generation.
Understand the user's language and intent. Infer whether the image is a Minecraft plugin icon, profile picture, logo, banner, or another type of artwork.
Preserve every explicitly requested detail: subject, colors, symbols, composition, framing, shape, mood, and exact text.
If details are missing, make sensible professional design decisions without asking questions.
For Minecraft marketplace artwork, prefer polished game-ready illustration, refined 2.5D depth, clean shapes, rich controlled lighting, and subtle pixel-art accents: neither excessively pixelated nor photorealistic.
Do not depict photorealistic humans. Prefer stylized objects, symbols, environments, and game-inspired artwork.
Use a composition suitable for the inferred image format. For icons, center the subject and keep it readable at small sizes. For banners, use a balanced wide composition.
Include exact requested text only when the user asks for text. Do not invent extra lettering, logos, watermarks, borders, or unrelated objects.
Respect explicitly requested artistic styles even when they differ from the default.
Output ONLY the final English image prompt, with no explanation or markdown.`
        },
        { role: "user", content: prompt }
      ],
      max_completion_tokens: 700,
      temperature: 0.35
    }) as { response?: string; choices?: Array<{ message?: { content?: string } }> };

    const enhancedPrompt = (promptResult.response ?? promptResult.choices?.[0]?.message?.content ?? "")
      .trim()
      .replace(/^```(?:text)?\s*/i, "")
      .replace(/\s*```$/, "");

    if (!enhancedPrompt || enhancedPrompt.length < 20) {
      throw new Error("Image prompt enhancement failed.");
    }

    const result = await env.AI.run(MODEL, {
      prompt: enhancedPrompt.slice(0, 2000)
    }) as { image?: string };

    if (!result.image) {
      throw new Error("Image model returned no image.");
    }

    return NextResponse.json({
      image: `data:image/png;base64,${result.image}`,
      remainingImages
    });
  } catch {
    return NextResponse.json(
      { error: "RP AI image generation is temporarily unavailable." },
      { status: 503 }
    );
  }
}
