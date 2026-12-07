import { NextRequest, NextResponse } from "next/server";
import { getShopEnv } from "@/lib/cloudflare/env";
import { checkRateLimit } from "@/lib/cloudflare/rate-limit";
import { createSecurityCode, hashPassword, hashToken } from "@/lib/cloudflare/crypto";
import { sendSecurityCode } from "@/lib/cloudflare/email";
import { verifyTurnstile } from "@/lib/cloudflare/turnstile";

function secureMatch(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function POST(request: NextRequest) {
  try {
    const rawBody: unknown = await request.json();
    const body = rawBody && typeof rawBody === "object" && !Array.isArray(rawBody)
      ? rawBody as Record<string, any> : {};
    const username = String(body.username ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const phone = String(body.phone ?? "").trim();
    const password = String(body.password ?? "");
    const turnstileToken = String(body.turnstileToken ?? "");
    const ownerSetupToken = String(body.ownerSetupToken ?? "");

    if (username.length < 3 || username.length > 24 || !/^[a-zA-Z0-9]+$/.test(username)) {
      return NextResponse.json({ error: "Username must contain only English letters and numbers (3–24 characters)." }, { status: 400 });
    }
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || !/^\+[1-9]\d{7,14}$/.test(phone)) {
      return NextResponse.json({ error: "Please enter a valid email address and phone number." }, { status: 400 });
    }
    if (password.length < 8 || password.length > 128 || !/^[a-zA-Z0-9@]+$/.test(password)) {
      return NextResponse.json({ error: "Password must be 8–128 characters and contain only English letters, numbers, and @." }, { status: 400 });
    }

    const env = await getShopEnv();
    const rate = await checkRateLimit(request, env, "auth:register", 5, 60, email);
    if (!rate.allowed) return NextResponse.json({ error: "Too many requests. Please try again later.", retryAfter: rate.retryAfter }, { status: 429, headers: rate.retryAfter > 0 ? { "Retry-After": String(rate.retryAfter) } : {} });

    const captchaError = await verifyTurnstile(env, turnstileToken, request.headers.get("CF-Connecting-IP") ?? undefined);
    if (captchaError) return NextResponse.json({ error: `Security verification failed (${captchaError}). Please complete the CAPTCHA and try again.` }, { status: 403 });

    const isInitialOwner = username.toLowerCase() === "rpcraft";
    if (isInitialOwner) {
      if (!env.OWNER_SETUP_TOKEN || !secureMatch(ownerSetupToken, env.OWNER_SETUP_TOKEN)) {
        return NextResponse.json({ error: "The Owner setup key is invalid." }, { status: 403 });
      }
      const owner = await env.DB.prepare("SELECT id FROM profiles WHERE role = 'owner' LIMIT 1").first();
      if (owner) return NextResponse.json({ error: "The initial Owner account has already been created." }, { status: 409 });
    }

    const existing = await env.DB.prepare(`
      SELECT u.id FROM users u
      LEFT JOIN profiles p ON p.id = u.id
      WHERE u.email = ? COLLATE NOCASE OR p.username = ? COLLATE NOCASE OR p.phone = ?
      LIMIT 1
    `).bind(email, username, phone).first();
    if (existing) return NextResponse.json({ error: "Email, username, or phone is already registered." }, { status: 409 });

    const userId = crypto.randomUUID();
    const code = createSecurityCode();
    const passwordHash = await hashPassword(password);
    const codeHash = await hashToken(code);

    await env.DB.batch([
      env.DB.prepare("INSERT INTO users (id, email, password_hash, email_verified) VALUES (?, ?, ?, 0)")
        .bind(userId, email, passwordHash),
      env.DB.prepare("INSERT INTO profiles (id, username, phone, role) VALUES (?, ?, ?, ?)")
        .bind(userId, username, phone, isInitialOwner ? "owner" : "user"),
      env.DB.prepare(`INSERT INTO email_verification_codes
        (id, user_id, email, code_hash, purpose, expires_at)
        VALUES (?, ?, ?, ?, 'signup', datetime('now', '+10 minutes'))`)
        .bind(crypto.randomUUID(), userId, email, codeHash)
    ]);

    try {
      await sendSecurityCode(env, email, code, "signup");
    } catch (error) {
      await env.DB.batch([
        env.DB.prepare("DELETE FROM profiles WHERE id = ?").bind(userId),
        env.DB.prepare("DELETE FROM users WHERE id = ?").bind(userId)
      ]);
      throw error;
    }

    return NextResponse.json({
      success: true,
      verificationRequired: true,
      message: "A verification code has been sent to your email address."
    }, { status: 201 });
  } catch (error) {
    console.error("Registration failed:", error);
    return NextResponse.json({ error: "Registration could not be completed. Check the Worker logs and email configuration, then try again." }, { status: 500 });
  }
}
