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

    const blocked = await guardMutation(request, `rp-ai-description:${user.id}`, 10, 3600);
    if (blocked) return blocked;

    const body = await request.json() as {
      name?: string;
      features?: string;
      version?: string;
      platform?: string;
      language?: string;
    };

    const name = body.name?.trim() || "";
    const features = body.features?.trim() || "";

    if (!name || name.length > 120 || !features || features.length > 4000) {
      return NextResponse.json({ error: "Enter a plugin name and features (maximum 4000 characters)." }, { status: 400 });
    }

    const env = await getShopEnv();
    const result = await env.AI.run("@cf/zai-org/glm-4.7-flash", {
      messages: [
        {
          role: "system",
          content: "You are RP AI Description Pro, an expert Minecraft plugin marketplace copywriter. Write accurate, professional, appealing plugin descriptions. Never invent features, commands, permissions, dependencies, compatibility, or performance claims. Use only supplied facts. Include an overview, features, compatibility, requirements, and installation only when supported by the input. Return clean Markdown in the requested language."
        },
        {
          role: "user",
          content: `Write a professional marketplace description.

Plugin: ${name}
Version: ${(body.version || "Not specified").slice(0, 40)}
Platform: ${(body.platform || "Not specified").slice(0, 120)}
Output language: ${body.language === "en" ? "English" : "Persian"}
Actual features and facts:
${features}`
        }
      ],
      max_completion_tokens: 1100,
      temperature: 0.45
    }) as { response?: string };

    if (!result.response) {
      return NextResponse.json({ error: "RP AI could not generate a description." }, { status: 503 });
    }

    return NextResponse.json({ description: result.response });
  } catch {
    return NextResponse.json({ error: "Description generation is temporarily unavailable." }, { status: 503 });
  }
}
