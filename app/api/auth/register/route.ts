import { NextRequest, NextResponse } from "next/server";
import { getShopEnv } from "@/lib/cloudflare/env";
import { checkRateLimit } from "@/lib/cloudflare/rate-limit";
import { createSecurityCode, hashPassword, hashToken } from "@/lib/cloudflare/crypto";
import { sendSecurityCode } from "@/lib/cloudflare/email";

export async function POST(request: NextRequest) {
  try {
    const rawBody: unknown = await request.json();
    const body = rawBody && typeof rawBody === "object" && !Array.isArray(rawBody)
      ? rawBody as Record<string, any>
      : {};

    const username = String(body.username ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const phone = String(body.phone ?? "").trim();
    const password = String(body.password ?? "");

    if (username.length < 3 || username.length > 24 || !/^[a-zA-Z0-9]+$/.test(username)) {
      return NextResponse.json({ error: "Username must contain only English letters and numbers (3–24 characters)." }, { status: 400 });
    }

    if (username.toLowerCase() === "rpcraft") {
      return NextResponse.json({ error: "This username is reserved." }, { status: 409 });
    }

    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ||
        !/^\+[1-9]\d{7,14}$/.test(phone)) {
      return NextResponse.json({ error: "Please enter a valid email address and phone number." }, { status: 400 });
    }

    if (password.length < 8 || password.length > 128 || !/^[a-zA-Z0-9@]+$/.test(password)) {
      return NextResponse.json({ error: "Password must be 8–128 characters and contain only English letters, numbers, and @." }, { status: 400 });
    }

    const env = await getShopEnv();
    const rate = await checkRateLimit(request, env, "auth:register", 5, 3600, email);

    if (!rate.allowed) {
      return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });
    }

    const existing = await env.DB.prepare(`
      SELECT u.id FROM users u
      LEFT JOIN profiles p ON p.id = u.id
      WHERE u.email = ? COLLATE NOCASE
         OR p.username = ? COLLATE NOCASE
         OR p.phone = ?
      LIMIT 1
    `).bind(email, username, phone).first();

    if (existing) {
      return NextResponse.json({
        error: "Email, username, or phone is already registered."
      }, { status: 409 });
    }

    const userId = crypto.randomUUID();
    const code = createSecurityCode();
    const passwordHash = await hashPassword(password);
    const codeHash = await hashToken(code);

    await env.DB.batch([
      env.DB.prepare(`
        INSERT INTO users (id, email, password_hash, email_verified)
        VALUES (?, ?, ?, 0)
      `).bind(userId, email, passwordHash),

      env.DB.prepare(`
        INSERT INTO profiles (id, username, phone)
        VALUES (?, ?, ?)
      `).bind(userId, username, phone),

      env.DB.prepare(`
        INSERT INTO email_verification_codes
          (id, user_id, email, code_hash, purpose, expires_at)
        VALUES (?, ?, ?, ?, 'signup', datetime('now', '+10 minutes'))
      `).bind(crypto.randomUUID(), userId, email, codeHash)
    ]);

    try {
      await sendSecurityCode(env, email, code, "signup");
    } catch {
      await env.DB.batch([
        env.DB.prepare("DELETE FROM profiles WHERE id = ?").bind(userId),
        env.DB.prepare("DELETE FROM users WHERE id = ?").bind(userId)
      ]);
      throw new Error("Registration email could not be sent.");
    }

    return NextResponse.json({
      success: true,
      verificationRequired: true,
      message: "A verification code has been sent to your email address."
    }, { status: 201 });

  } catch {
    return NextResponse.json({
      error: "Registration could not be completed. Please try again."
    }, { status: 500 });
  }
}
