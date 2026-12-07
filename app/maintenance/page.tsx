"use client";

import { useEffect, useState } from "react";

export default function MaintenancePage() {
  const [language, setLanguage] = useState<"fa" | "en">("fa");

  useEffect(() => {
    const saved = localStorage.getItem("rpcraft-language");
    const initial = saved === "fa" || saved === "en" ? saved : (document.documentElement.lang === "en" ? "en" : "fa");
    setLanguage(initial);
    document.cookie = `rpcraft-language=${initial}; path=/; max-age=31536000; samesite=lax`;
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === "fa" ? "rtl" : "ltr";
    localStorage.setItem("rpcraft-language", language);
    document.cookie = `rpcraft-language=${language}; path=/; max-age=31536000; samesite=lax`;
  }, [language]);

  const fa = language === "fa";

  return (
    <main dir={fa ? "rtl" : "ltr"} style={{
      minHeight: "100vh",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: "24px",
      background: "radial-gradient(circle at 50% 30%, #292044 0%, #100e18 55%, #09080d 100%)",
      color: "#fff",
      fontFamily: "inherit",
      textAlign: "center"
    }}>
      <section style={{ maxWidth: 620 }}>
        <div style={{
          width: 88,
          height: 88,
          margin: "0 auto 28px",
          borderRadius: 26,
          display: "grid",
          placeItems: "center",
          background: "linear-gradient(135deg,#8b5cf6,#f59e0b)",
          fontSize: 38
        }}>⚒</div>
        <p style={{ color: "#c4a7ff", letterSpacing: 3, fontWeight: 800 }}>
          RPCRAFT SHOP
        </p>
        <div style={{ display: "flex", justifyContent: "center", marginTop: 18 }}>
          <button
            onClick={() => setLanguage(fa ? "en" : "fa")}
            className="language-toggle"
          >
            {fa ? "EN" : "FA"}
          </button>
        </div>
        <h1 style={{ fontSize: "clamp(30px,7vw,54px)", margin: "18px 0", fontWeight: 900 }}>
          {fa ? "در حال به‌روزرسانی هستیم!" : "We're Updating!"}
        </h1>
        <p style={{ color: "#c4bdcf", lineHeight: 2, fontSize: 17 }}>
          {fa
            ? "فروشگاه RPCRAFT SHOP موقتاً برای انجام به‌روزرسانی و بهبود خدمات در دسترس نیست. به‌زودی با امکانات بهتر برمی‌گردیم."
            : "RPCRAFT SHOP is temporarily unavailable while we perform updates and improve our services. We'll be back soon with an improved experience."}
        </p>
        <div style={{
          marginTop: 32,
          padding: "14px 20px",
          border: "1px solid #51416e",
          borderRadius: 14,
          color: "#e9d5ff",
          background: "#ffffff08"
        }}>
          {fa ? "ممنون از صبر و همراهی شما ❤️" : "Thank you for your patience and support ❤️"}
        </div>
        <p style={{ color: "#81778f", fontSize: 12, marginTop: 35 }}>
          © RPCRAFT SHOP — All rights reserved.
        </p>
      </section>
    </main>
  );
}
