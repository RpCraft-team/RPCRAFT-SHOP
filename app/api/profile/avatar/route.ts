import { guardMutation } from "@/lib/cloudflare/api-guard";
import { NextRequest, NextResponse } from "next/server";
import { getShopEnv } from "@/lib/cloudflare/env";
import { getSessionUser } from "@/lib/cloudflare/session";

const MAX_SIZE = 5 * 1024 * 1024;

function validImage(type: string, bytes: Uint8Array): boolean {
  if (type === "image/png") return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  if (type === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (type === "image/gif") return String.fromCharCode(...bytes.slice(0, 3)) === "GIF";
  if (type === "image/webp") return String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  return false;
}

export async function POST(request: NextRequest) {
  const guard = await guardMutation(request, "api:post:profile:avatar", 5, 3600);
  if (guard) return guard;

  try {
    const token = request.cookies.get("rpcraft_session")?.value;
    const user = token ? await getSessionUser(token) : null;
    if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    const env = await getShopEnv();
    if (user.role !== "owner") {
      const account = await env.DB.prepare(`
        SELECT subscription_tier,
          CASE WHEN is_premium = 1 AND (premium_until IS NULL OR premium_until > CURRENT_TIMESTAMP)
          THEN 1 ELSE 0 END AS active_premium
        FROM profiles WHERE id = ?
      `).bind(user.id).first<{ subscription_tier: string; active_premium: number }>();
      const tier = account?.active_premium ? account.subscription_tier : "standard";
      if (tier !== "premium" && tier !== "premium_plus") {
        return NextResponse.json({
          error: "Profile picture uploads require Premium or Premium+."
        }, { status: 403 });
      }
    }

    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File) || file.size < 1 || file.size > MAX_SIZE) {
      return NextResponse.json({ error: "Choose an image between 1 byte and 5 MB." }, { status: 400 });
    }

    const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    if (!validImage(file.type, bytes)) {
      return NextResponse.json({ error: "Only valid PNG, JPEG, GIF, or WebP images are allowed." }, { status: 400 });
    }

    if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
      return NextResponse.json({ error: "Storage service is not configured." }, { status: 503 });
    }

    const extension = file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1];
    const fileKey = `avatars/${user.id}/${crypto.randomUUID()}.${extension}`;
    const baseUrl = env.SUPABASE_URL.replace(/\/+$/, "");
    const objectPath = fileKey.split("/").map(encodeURIComponent).join("/");
    const uploadUrl = `${baseUrl}/storage/v1/object/plugin-icons/${objectPath}`;

    const uploaded = await fetch(uploadUrl, {
      method: "POST",
      headers: {
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
        "Content-Type": file.type,
        "x-upsert": "false",
        "cache-control": "3600"
      },
      body: file
    });

    if (!uploaded.ok) return NextResponse.json({ error: "Storage upload failed." }, { status: 502 });

    const avatarUrl = `${baseUrl}/storage/v1/object/public/plugin-icons/${objectPath}`;
    await env.DB.prepare("UPDATE profiles SET avatar_url = ? WHERE id = ?").bind(avatarUrl, user.id).run();

    return NextResponse.json({ success: true, avatar_url: avatarUrl }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Could not update profile picture." }, { status: 500 });
  }
}
