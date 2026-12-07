import { NextRequest, NextResponse } from "next/server";
import { getShopEnv } from "@/lib/cloudflare/env";
import { getSessionUser } from "@/lib/cloudflare/session";
import { guardMutation } from "@/lib/cloudflare/api-guard";

export async function POST(request: NextRequest) {
  const guard = await guardMutation(request, "api:maintenance:request", 10, 3600);
  if (guard) return guard;

  try {
    const token = request.cookies.get("rpcraft_session")?.value;
    const user = token ? await getSessionUser(token) : null;
    if (!user || (user.role !== "owner" && user.role !== "admin"))
      return NextResponse.json({error:"Permission denied."}, {status:403});

    const body = await request.json() as { action?: string; notificationId?: string };
    const env = await getShopEnv();

    if (body.action === "request") {
      if (user.role !== "admin")
        return NextResponse.json({error:"Only Admin requests require approval."}, {status:403});

      const owner = await env.DB.prepare(
        "SELECT id FROM profiles WHERE role = 'owner' LIMIT 1"
      ).first<{id:string}>();
      if (!owner) return NextResponse.json({error:"Owner account not found."}, {status:404});

      const existing = await env.DB.prepare(
        "SELECT id FROM notifications WHERE recipient_id = ? AND type = 'maintenance_request' AND target_type = 'maintenance_request' AND is_read = 0 LIMIT 1"
      ).bind(owner.id).first<{id:string}>();
      if (existing) return NextResponse.json({success:true, pending:true});

      const id = crypto.randomUUID();
      await env.DB.prepare(
        "INSERT INTO notifications (id, recipient_id, type, title, message, target_type, target_id) VALUES (?, ?, 'maintenance_request', ?, ?, 'maintenance_request', ?)"
      ).bind(id, owner.id, "Maintenance mode approval", `${user.username} requested permission to enable maintenance mode.`, id).run();
      return NextResponse.json({success:true});
    }

    if (body.action === "approve" || body.action === "reject") {
      if (user.role !== "owner" || !body.notificationId || body.notificationId.length > 100)
        return NextResponse.json({error:"Owner approval required."}, {status:403});

      const item = await env.DB.prepare(
        "SELECT id FROM notifications WHERE id = ? AND recipient_id = ? AND type = 'maintenance_request' AND target_type = 'maintenance_request' AND is_read = 0 LIMIT 1"
      ).bind(body.notificationId, user.id).first<{id:string}>();
      if (!item) return NextResponse.json({error:"Request not found or already handled."}, {status:404});

      if (body.action === "approve") {
        await env.DB.prepare(`
          INSERT INTO site_settings (key, value, updated_at) VALUES ('maintenance_mode', 'true', CURRENT_TIMESTAMP)
          ON CONFLICT(key) DO UPDATE SET value = 'true', updated_at = CURRENT_TIMESTAMP
        `).run();
      }
      await env.DB.prepare("UPDATE notifications SET is_read = 1 WHERE id = ? AND recipient_id = ?")
        .bind(body.notificationId, user.id).run();
      return NextResponse.json({success:true, approved:body.action === "approve"});
    }

    return NextResponse.json({error:"Invalid action."}, {status:400});
  } catch {
    return NextResponse.json({error:"Maintenance request could not be processed."}, {status:500});
  }
}
