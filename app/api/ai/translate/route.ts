import { NextRequest, NextResponse } from "next/server";
import { getShopEnv } from "@/lib/cloudflare/env";
import { getSessionUser } from "@/lib/cloudflare/session";
import { guardMutation } from "@/lib/cloudflare/api-guard";

export async function POST(request: NextRequest) {
  try {
    const token = request.cookies.get("rpcraft_session")?.value;
    const user = token ? await getSessionUser(token) : null;

    if (!user || !["owner", "admin", "seller"].includes(user.role)) {
      return NextResponse.json({ error: "Seller access required." }, { status: 403 });
    }

    const blocked = await guardMutation(request, `rp-ai-translate:${user.id}`, 15, 3600);
    if (blocked) return blocked;

    const body = await request.json() as {
      text?: string;
      targetLanguage?: string;
      sourceLanguage?: string;
    };

    const content = body.text?.trim() || "";
    const target = body.targetLanguage?.trim() || "Persian";
    const source = body.sourceLanguage?.trim() || "Auto-detect";

    if (!content || content.length > 12000 || target.length > 50 || source.length > 50) {
      return NextResponse.json({ error: "Text must contain 1–12000 characters and language names must be short." }, { status: 400 });
    }

    const env = await getShopEnv();
    const result = await env.AI.run("@cf/zai-org/glm-4.7-flash", {
      messages: [
        {
          role: "system",
          content: "You are an expert Minecraft software localization translator. Translate naturally and accurately. Preserve all code blocks, YAML/JSON structure, indentation, file paths, Java identifiers, class and method names, package names, commands, permissions, placeholders such as %player%, MiniMessage tags, color codes, Minecraft formatting codes, URLs, and technical keys exactly. Do not translate content inside code blocks. Do not add explanations or invented content. Return only the translated text."
        },
        {
          role: "user",
          content: `Translate from ${source} to ${target}. Preserve Minecraft and plugin technical syntax exactly.\n\n${content}`
        }
      ],
      max_completion_tokens: 3000,
      temperature: 0.2
    }) as { response?: string };

    if (!result.response) {
      return NextResponse.json({ error: "Translation could not be generated." }, { status: 503 });
    }

    return NextResponse.json({ translation: result.response });
  } catch {
    return NextResponse.json({ error: "Minecraft translation is temporarily unavailable." }, { status: 503 });
  }
}
