import type { Metadata } from "next";
import { cookies } from "next/headers";
import { getShopEnv } from "@/lib/cloudflare/env";
import { getSessionUser } from "@/lib/cloudflare/session";
import "./globals.css";
import RPAIWidget from "./components/rp-ai-widget";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "RPCRAFT SHOP | Minecraft Plugin Marketplace",
  description: "Discover, publish, and download free and premium Minecraft plugins.",
  verification: { google: "GMaQOTqS6qe-zTQVgaWU7P9oGuufLhMY0WQzELCnBFY" },
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000")
};

async function isMaintenanceForVisitor() {
  try {
    const env = await getShopEnv();
    const setting = await env.DB.prepare(
      "SELECT value FROM site_settings WHERE key = 'maintenance_mode' LIMIT 1"
    ).first<{ value: string }>();

    if (!setting) return false;

    let enabled = false;
    try {
      enabled = JSON.parse(setting.value) === true;
    } catch {
      enabled = false;
    }

    if (!enabled) return false;

    const cookieStore = await cookies();
    const token = cookieStore.get("rpcraft_session")?.value;
    const user = token ? await getSessionUser(token) : null;

    return user?.role !== "owner" && user?.role !== "admin";
  } catch {
    return false;
  }
}

export default async function RootLayout({
  children
}: Readonly<{ children: React.ReactNode }>) {
  const cookieStore = await cookies();
  const language = cookieStore.get("rpcraft-language")?.value === "en" ? "en" : "fa";
  const maintenance = await isMaintenanceForVisitor();

  return (
    <html lang={language} dir={language === "fa" ? "rtl" : "ltr"}>
      <body>
        {maintenance ? (
          <main style={{minHeight:"100vh",background:"#000",color:"#fff",display:"flex",alignItems:"center",justifyContent:"center",padding:"24px",textAlign:"center"}}>
            <h1 style={{fontSize:"clamp(28px,5vw,48px)",fontWeight:700}}>{language === "fa" ? "سایت در حال بروزرسانی است" : "Updating site"}</h1>
          </main>
        ) : children}
        {!maintenance && <RPAIWidget />}
      </body>
    </html>
  );
}
