"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Package, Download } from "lucide-react";

type Creator = { id: string; username: string; role: string; is_premium: number; subscription_tier?: "standard" | "premium" | "premium_plus" };
type Product = {
  id: string;
  name: string;
  description: string;
  version: string;
  is_free: boolean;
  price: number;
  icon_url: string | null;
  download_count?: number;
};

export default function CreatorProfilePage() {
  const params = useParams();
  const username = decodeURIComponent(String(params.username || ""));
  const [language, setLanguage] = useState<"fa" | "en">("fa");
  const [creator, setCreator] = useState<Creator | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fa = language === "fa";
  const t = (faText: string, enText: string) => fa ? faText : enText;
  const number = (value: number) =>
    new Intl.NumberFormat(fa ? "fa-IR" : "en-US").format(value);
  const money = (value: number) =>
    `${number(value)} ${t("تومان", "Toman")}`;

  const roleLabel = (role: string) => {
    const roles: Record<string, [string, string]> = {
      owner: ["مالک سایت", "Site Owner"],
      admin: ["مدیر", "Administrator"],
      seller: ["فروشنده", "Seller"]
    };
    const label = roles[role] || ["عضو", "Member"];
    return t(label[0], label[1]);
  };

  useEffect(() => {
    const saved = localStorage.getItem("rpcraft-language");
    const initial = saved === "fa" || saved === "en" ? saved : (document.documentElement.lang === "en" ? "en" : "fa");
    setLanguage(initial);
    document.cookie = `rpcraft-language=${initial}; path=/; max-age=31536000; samesite=lax`;
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = fa ? "rtl" : "ltr";
    localStorage.setItem("rpcraft-language", language);
    document.cookie = `rpcraft-language=${language}; path=/; max-age=31536000; samesite=lax`;
  }, [language, fa]);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const response = await fetch(`/api/creators/${encodeURIComponent(username)}`);
        const data: any = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Could not load creator profile.");
        }

        if (!active) return;
        setCreator(data.creator as Creator);
        setProducts((data.products || []) as Product[]);
      } catch {
        if (active) {
          setError("PROFILE_LOAD_ERROR");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [username]);

  const downloads = products.reduce(
    (sum, item) => sum + (Number(item.download_count) || 0),
    0
  );

  if (loading) {
    return (
      <main dir={fa ? "rtl" : "ltr"} className="creator-profile">
        <p>{t("در حال دریافت پروفایل...", "Loading profile...")}</p>
      </main>
    );
  }

  if (!creator) {
    return (
      <main dir={fa ? "rtl" : "ltr"} className="creator-profile">
        <div className="flex justify-between items-center gap-3">
          <Link className="btn outline" href="/">
            <ArrowRight size={17} /> {t("بازگشت به فروشگاه", "Back to Store")}
          </Link>
          <button className="language-toggle" onClick={() => setLanguage(fa ? "en" : "fa")}>
            {fa ? "EN" : "FA"}
          </button>
        </div>
        <div className="empty-state">
          <Package />
          <h2>{t("پروفایل پیدا نشد", "Profile Not Found")}</h2>
          <p>{error === "PROFILE_LOAD_ERROR"
            ? t("دریافت اطلاعات این سازنده ناموفق بود.", "Could not load this creator's profile.")
            : error}</p>
        </div>
      </main>
    );
  }

  return (
    <main dir={fa ? "rtl" : "ltr"} className="creator-profile">
      <div className="flex justify-between items-center gap-3">
        <Link className="btn outline" href="/">
          <ArrowRight size={17} /> {t("بازگشت به فروشگاه", "Back to Store")}
        </Link>
        <button className="language-toggle" onClick={() => setLanguage(fa ? "en" : "fa")}>
          {fa ? "EN" : "FA"}
        </button>
      </div>

      <section className="profile-banner">
        <div className="profile-avatar">{creator.username.slice(0, 1).toUpperCase()}</div>
        <div>
          <div className="eyebrow">RPCRAFT CREATOR PROFILE</div>
          <h1>{creator.role === "owner" ? "RpCraft" : creator.username}{" "}
              {creator.role === "admin" && <span className="profile-admin-badge" title="Admin">ADMIN</span>}
              {creator.role !== "owner" && creator.is_premium === 1 && creator.subscription_tier === "premium" && <span className="profile-premium-diamond" title="Premium">◆ PREMIUM</span>}
              {creator.role !== "owner" && creator.is_premium === 1 && creator.subscription_tier === "premium_plus" && <span className="profile-premium-plus-badge" title="Premium+">💎 PREMIUM+</span>}
            </h1>
          <p>{t("عضو جامعه سازندگان RPCRAFT SHOP", "Member of the RPCRAFT SHOP creator community")}</p>
          <span className="profile-role">{creator.role === "owner" ? "OWNER" : roleLabel(creator.role)}</span>
        </div>
      </section>

      <section className="profile-stats">
        <div className="profile-stat">
          <small>{t("پلاگین‌های منتشرشده", "Published Plugins")}</small>
          <b>{number(products.length)}</b>
        </div>
        <div className="profile-stat">
          <small>{t("مجموع دانلودها", "Total Downloads")}</small>
          <b>{number(downloads)}</b>
        </div>
        <div className="profile-stat">
          <small>{t("نوع حساب", "Account Type")}</small>
          <b>{creator.role === "seller" || creator.role === "owner"
            ? t("سازنده", "Creator")
            : t("کاربر", "User")}</b>
        </div>
      </section>

      <div className="profile-products-heading">
        <h2>{t("پلاگین‌های منتشرشده", "Published Plugins")}</h2>
        <span>{number(products.length)} {t("محصول", "Products")}</span>
      </div>

      {products.length ? (
        <div className="profile-product-grid">
          {products.map(product => (
            <Link href={`/plugin/${product.id}`} className="profile-product" key={product.id}>
              <div className="profile-product-icon">
                {product.icon_url
                  ? <img src={product.icon_url} alt={product.name} />
                  : <Package size={35} />}
              </div>
              <h3>{product.name}</h3>
              <p>{product.description}</p>
              <small>
                {product.is_free ? t("رایگان", "Free") : money(product.price)}
                {" · "}
                {t("نسخه", "Version")} {product.version}
              </small>
              <p>
                <Download size={13} style={{ display: "inline", verticalAlign: "middle" }} />
                {" "}{number(Number(product.download_count) || 0)} {t("دانلود", "Downloads")}
              </p>
            </Link>
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <Package />
          <h3>{t("هنوز پلاگینی منتشر نشده است", "No Plugins Published Yet")}</h3>
          <p>{t(
            "محصولات تأییدشده این سازنده در این بخش نمایش داده می‌شوند.",
            "Approved products from this creator will appear here."
          )}</p>
        </div>
      )}

      {error && <p className="form-hint">
        {error === "PROFILE_LOAD_ERROR"
          ? t("دریافت اطلاعات این سازنده ناموفق بود.", "Could not load this creator's profile.")
          : error}
      </p>}
    </main>
  );
}
