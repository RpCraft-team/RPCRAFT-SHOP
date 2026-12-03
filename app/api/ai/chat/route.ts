import { NextRequest, NextResponse } from "next/server";
import { getShopEnv } from "@/lib/cloudflare/env";
import { getSessionUser } from "@/lib/cloudflare/session";
import { guardMutation } from "@/lib/cloudflare/api-guard";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

const MODEL = "@cf/zai-org/glm-4.7-flash";
const SYSTEM_PROMPT = `You are RP AI, the intelligent assistant of RPCRAFT SHOP, a Minecraft plugin marketplace.
Respond naturally and personally to each message. Greetings and casual conversation are allowed.
Answer questions about RPCRAFT SHOP, accounts, login, registration, plugins, uploads, downloads, creators, purchases, Premium, and support.
For unrelated topics, politely explain that you specialize in RPCRAFT SHOP.
Never claim an action was completed unless the application actually confirms it.
Never request passwords, session tokens, or sensitive account information.
Reply in the language used by the user. Be friendly, clear, and concise.`;

export async function POST(request: NextRequest) {
  try {
    const userToken = request.cookies.get("rpcraft_session")?.value;
    const user = userToken ? await getSessionUser(userToken) : null;

    const blocked = await guardMutation(
      request,
      user ? `rp-ai-chat:${user.id}` : "rp-ai-chat-guest",
      user ? 20 : 8,
      60
    );
    if (blocked) return blocked;

    const body = await request.json() as { message?: string };
    const message = typeof body.message === "string" ? body.message.trim() : "";

    if (!message || message.length > 4000) {
      return NextResponse.json(
        { error: "Message must contain 1 to 4000 characters." },
        { status: 400 }
      );
    }

    const env = await getShopEnv();
    let remainingQuestions: number | null = null;

    if (user && user.role !== "owner") {
      const account = await env.DB.prepare(`
        SELECT CASE
          WHEN is_premium = 1 AND
            (premium_until IS NULL OR premium_until > CURRENT_TIMESTAMP)
          THEN 1 ELSE 0
        END AS is_premium
        FROM profiles WHERE id = ?
      `).bind(user.id).first<{ is_premium: number }>();

      if (!account?.is_premium) {
        const current = await env.DB.prepare(`
          SELECT question_count, cooldown_until
          FROM ai_chat_limits WHERE user_id = ?
        `).bind(user.id).first<{
          question_count: number;
          cooldown_until: string | null;
        }>();

        if (current?.cooldown_until &&
            new Date(current.cooldown_until.replace(" ", "T") + "Z").getTime() > Date.now()) {
          return NextResponse.json({
            error: "You have used 15 consecutive questions. Please wait 20 minutes before continuing.",
            cooldownUntil: current.cooldown_until
          }, { status: 429 });
        }

        await env.DB.prepare(`
          INSERT INTO ai_chat_limits (user_id, question_count, cooldown_until, updated_at)
          VALUES (?, 1, NULL, CURRENT_TIMESTAMP)
          ON CONFLICT(user_id) DO UPDATE SET
            question_count = CASE
              WHEN ai_chat_limits.cooldown_until IS NOT NULL
                AND ai_chat_limits.cooldown_until <= CURRENT_TIMESTAMP
              THEN 1 ELSE ai_chat_limits.question_count + 1
            END,
            cooldown_until = CASE
              WHEN ai_chat_limits.cooldown_until IS NOT NULL
                AND ai_chat_limits.cooldown_until <= CURRENT_TIMESTAMP
              THEN NULL
              WHEN ai_chat_limits.question_count + 1 >= 15
              THEN datetime('now', '+20 minutes')
              ELSE ai_chat_limits.cooldown_until
            END,
            updated_at = CURRENT_TIMESTAMP
          WHERE ai_chat_limits.cooldown_until IS NULL
            OR ai_chat_limits.cooldown_until <= CURRENT_TIMESTAMP
        `).bind(user.id).run();

        const updated = await env.DB.prepare(`
          SELECT question_count FROM ai_chat_limits WHERE user_id = ?
        `).bind(user.id).first<{ question_count: number }>();

        remainingQuestions = Math.max(0, 15 - Number(updated?.question_count ?? 0));
      }
    }

    let conversationId = request.cookies.get("rpcraft_ai_session")?.value;
    const newConversation = !conversationId || !/^[a-f0-9-]{36}$/i.test(conversationId);
    if (newConversation) conversationId = crypto.randomUUID();
    const activeConversationId = conversationId!;

    const key = `rpai:chat:${activeConversationId}`;
    const history = await env.SESSION_KV.get<ChatMessage[]>(key, "json") ?? [];

    const messages = [
      { role: "system" as const, content: SYSTEM_PROMPT },
      ...history.slice(-20),
      { role: "user" as const, content: message }
    ];

    const result = await env.AI.run(MODEL, {
      messages,
      max_completion_tokens: 700,
      temperature: 0.7
    }) as { response?: string; choices?: Array<{ message?: { content?: string } }> };

    const reply = result.response ?? result.choices?.[0]?.message?.content;
    if (!reply || typeof reply !== "string") {
      throw new Error("The AI model returned an empty response.");
    }

    const updatedHistory: ChatMessage[] = [
      ...history.slice(-20),
      { role: "user", content: message },
      { role: "assistant", content: reply }
    ];

    await env.SESSION_KV.put(key, JSON.stringify(updatedHistory), {
      expirationTtl: 86400
    });

    const response = NextResponse.json({ reply, remainingQuestions });
    if (newConversation) {
      response.cookies.set("rpcraft_ai_session", activeConversationId, {
        httpOnly: true,
        secure: true,
        sameSite: "lax",
        path: "/",
        maxAge: 86400
      });
    }
    return response;
  } catch {
    return NextResponse.json(
      { error: "RP AI is temporarily unavailable. Please try again." },
      { status: 503 }
    );
  }
}
