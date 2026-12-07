import { NextRequest, NextResponse } from "next/server";
import { getShopEnv } from "./env";
import { getSessionUser } from "./session";

export async function blockDuringMaintenance(request: NextRequest) {
  try {
    const env = await getShopEnv();
    const setting = await env.DB.prepare(
      "SELECT value FROM site_settings WHERE key = 'maintenance_mode' LIMIT 1"
    ).first<{ value: string }>();

    if (JSON.parse(setting?.value ?? "false") !== true) return null;

    const token = request.cookies.get("rpcraft_session")?.value;
    const user = token ? await getSessionUser(token) : null;

    if (user?.role === "owner" || user?.role === "admin") return null;

    return NextResponse.json(
      { error: "The store is temporarily under maintenance." },
      { status: 503, headers: { "Retry-After": "300" } }
    );
  } catch {
    return NextResponse.json(
      { error: "Maintenance status could not be verified." },
      { status: 503 }
    );
  }
}
